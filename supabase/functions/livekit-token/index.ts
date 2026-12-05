import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { AccessToken } from "npm:livekit-server-sdk@2.20.1";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
function json(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
 if(req.method!=="POST") return json({error:"POST required"},405);
 const authorization=req.headers.get("Authorization");
 if(!authorization?.startsWith("Bearer ")) return json({error:"Sign-in required"},401);
 const url=Deno.env.get("SUPABASE_URL");
 const anon=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
 const lkUrl=Deno.env.get("LIVEKIT_URL"), lkKey=Deno.env.get("LIVEKIT_API_KEY"), lkSecret=Deno.env.get("LIVEKIT_API_SECRET");
 if(!url||!anon) return json({error:"Supabase function configuration is incomplete."},503);
 if(!lkUrl||!lkKey||!lkSecret) return json({error:"LiveKit is not configured. Add LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET as Supabase function secrets."},503);
 const sb=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authErr}=await sb.auth.getUser();
 if(authErr||!user) return json({error:"Invalid or expired session."},401);
 const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!service) return json({error:"Server configuration is incomplete."},503);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const blockedWith=async(otherId:string)=>{
  const {data,error}=await admin.from("user_blocks").select("blocker_id")
   .or(`and(blocker_id.eq.${user.id},blocked_id.eq.${otherId}),and(blocker_id.eq.${otherId},blocked_id.eq.${user.id})`).limit(1);
  if(error) throw new Error("Could not verify account privacy settings.");
  return (data??[]).length>0;
 };
 let input:{resource_type?:string;resource_id?:string};
 try{input=await req.json();}catch{return json({error:"Invalid JSON body."},400);}
 const kind=input.resource_type,id=input.resource_id;
 if(!id||!/^[0-9a-f-]{36}$/i.test(id)) return json({error:"A valid resource_id is required."},400);
 let room="",publish=false;
 if(kind==="call"){
  const {data:call}=await sb.from("call_sessions").select("id,caller_id,callee_id,status").eq("id",id).maybeSingle();
  if(!call) return json({error:"Call not found or access denied."},404);
  if(![call.caller_id,call.callee_id].includes(user.id)) return json({error:"Not a call participant."},403);
  if(!["ringing","accepted"].includes(call.status)) return json({error:"This call is no longer active."},409);
  const otherId=call.caller_id===user.id?call.callee_id:call.caller_id;
  try{if(await blockedWith(otherId)) return json({error:"Calls are unavailable due to account privacy settings."},403);}
  catch{return json({error:"Could not verify account privacy settings."},503);}
  room="fluixx-call-"+call.id; publish=true;
 }else if(kind==="live"){
  const {data:live}=await sb.from("live_rooms").select("id,host_id,status").eq("id",id).maybeSingle();
  if(!live||live.status!=="live") return json({error:"Live room is not available."},404);
  try{if(live.host_id!==user.id&&await blockedWith(live.host_id)) return json({error:"This live room is unavailable due to account privacy settings."},403);}
  catch{return json({error:"Could not verify account privacy settings."},503);}
  if(live.host_id===user.id) publish=true;
  else{
   const {data:member}=await sb.from("live_room_members").select("role,left_at").eq("room_id",id).eq("user_id",user.id).is("left_at",null).maybeSingle();
   if(!member) return json({error:"Join this live room before requesting a viewer token."},403);
   publish=member.role==="speaker";
  }
  room="fluixx-live-"+live.id;
 }else return json({error:"resource_type must be call or live."},400);
 const at=new AccessToken(lkKey,lkSecret,{identity:user.id,name:user.user_metadata?.display_name??user.email??"FLUIXX member",ttl:"10m"});
 at.addGrant({roomJoin:true,room,canPublish:publish,canSubscribe:true,canPublishData:true});
 return json({token:await at.toJwt(),server_url:lkUrl,room,can_publish:publish,expires_in:600});
});