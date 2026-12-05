import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Content-Type":"application/json"};
function reply(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:cors});}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const jwt=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"");
 if(!jwt)return reply({error:"Authentication required"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service)return reply({error:"Server configuration incomplete"},500);
 const auth=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+jwt}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await auth.auth.getUser(jwt);
 if(authError||!user)return reply({error:"Invalid session"},401);
 const body=await req.json().catch(()=>({}));
 const callId=typeof body.call_id==="string"?body.call_id:"";
 if(!/^[0-9a-f-]{36}$/i.test(callId))return reply({error:"Valid call_id required"},400);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:call,error}=await admin.from("call_sessions").select("id,conversation_id,caller_id,callee_id,call_type,status").eq("id",callId).maybeSingle();
 if(error||!call||call.caller_id!==user.id||call.status!=="ringing")return reply({error:"Call not found or caller not authorized"},403);
 const {data:members}=await admin.from("conversation_members").select("user_id").eq("conversation_id",call.conversation_id);
 const memberIds=new Set((members??[]).map((m:any)=>m.user_id));
 if(!memberIds.has(call.caller_id)||!memberIds.has(call.callee_id))return reply({error:"Conversation membership check failed"},403);
 const {data:blocks,error:blockError}=await admin.from("user_blocks").select("blocker_id").or(`and(blocker_id.eq.${call.caller_id},blocked_id.eq.${call.callee_id}),and(blocker_id.eq.${call.callee_id},blocked_id.eq.${call.caller_id})`).limit(1);
 if(blockError)return reply({error:"Could not verify call privacy settings"},500);
 if((blocks??[]).length)return reply({sent:0,reason:"Call blocked by account privacy settings"});
 const {data:tokens,error:tokenError}=await admin.from("device_push_tokens").select("expo_push_token").eq("user_id",call.callee_id).eq("enabled",true);
 if(tokenError)return reply({error:"Could not load recipient devices"},500);
 const valid=(tokens??[]).filter((t:any)=>typeof t.expo_push_token==="string"&&t.expo_push_token.startsWith("ExponentPushToken["));
 if(!valid.length)return reply({sent:0,reason:"No registered recipient devices"});

 // One claim per call/recipient prevents duplicate alerts across retries and devices.
 const {data:claims,error:claimError}=await admin.schema("private")
  .from("call_push_delivery_claims")
  .upsert([{call_id:call.id,recipient_id:call.callee_id}],{onConflict:"call_id,recipient_id",ignoreDuplicates:true})
  .select("recipient_id");
 if(claimError)return reply({error:"Could not reserve call notification delivery"},500);
 if(!(claims??[]).some((claim:any)=>claim.recipient_id===call.callee_id))
  return reply({sent:0,reason:"Already notified for this call"});

 const payloads=valid.map((t:any)=>({to:t.expo_push_token,sound:"default",title:call.call_type==="video"?"Incoming FLUIXX video call":"Incoming FLUIXX voice call",body:"Tap to open your inbox and answer.",data:{call_id:call.id,conversation_id:call.conversation_id,call_type:call.call_type},priority:"high",channelId:"default"}));
 const results=[];
 for(let i=0;i<payloads.length;i+=100){
  let response:Response;
  try {
   response=await fetch("https://exp.host/--/api/v2/push/send",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(payloads.slice(i,i+100))});
  } catch {
   // The provider may have accepted the request before the connection failed.
   // Keep the claim to avoid sending duplicate incoming-call alerts.
   return reply({error:"Push delivery result is uncertain; duplicate retry suppressed"},502);
  }
  if(!response.ok){
   await admin.schema("private").from("call_push_delivery_claims")
    .delete().eq("call_id",call.id).eq("recipient_id",call.callee_id);
   return reply({error:"Expo push service rejected delivery",status:response.status},502);
  }
  const providerBody = await response.json().catch(() => null);
  if (!providerBody || !Array.isArray(providerBody.data) || providerBody.data.length !== payloads.slice(i, i + 100).length) {
   // An ambiguous provider response may mean delivery occurred; retain the claim.
   return reply({error:"Push delivery result is uncertain; duplicate retry suppressed"},502);
  }
  results.push(providerBody);
  const ticketErrors = providerBody.data.filter((ticket:any) => ticket?.status === "error");
  const ticketSuccesses = providerBody.data.filter((ticket:any) => ticket?.status === "ok");
  if (ticketErrors.length && !ticketSuccesses.length && i + 100 >= payloads.length) {
   await admin.schema("private").from("call_push_delivery_claims")
    .delete().eq("call_id",call.id).eq("recipient_id",call.callee_id);
   return reply({error:"Expo rejected every device notification",details:ticketErrors.map((ticket:any)=>ticket.message??"Push ticket error")},502);
  }
 }
 return reply({sent:valid.length,results});
});