"use client";


import {
 useEffect,
 useState,
} from "react";


import {
 createClient,
} from "@/lib/supabase/client";


export type AuthUser={
 id:string;
 email:string|null;
};



export function useAuth(){


 const supabase =
 createClient();


 const [
  user,
  setUser
 ] =
 useState<AuthUser|null>(null);


 const [
  loading,
  setLoading
 ] =
 useState(true);



 useEffect(()=>{


 async function init(){


 const {
  data,
 }=
 await supabase.auth.getUser();


 setUser(
  data.user
  ?
  {
   id:data.user.id,
   email:data.user.email ?? null,
  }
  :
  null
 );


 setLoading(false);


 }


 init();



 const {
  data:listener,
 }=
 supabase.auth.onAuthStateChange(
 (
  _event,
  session
 )=>{


 setUser(
 session?.user
 ?
 {
 id:session.user.id,
 email:session.user.email ?? null,
 }
 :
 null
 );


 });


 return ()=>{
 listener.subscription.unsubscribe();
 };


 },[]);



 return {
  user,
  loading,
 };


}