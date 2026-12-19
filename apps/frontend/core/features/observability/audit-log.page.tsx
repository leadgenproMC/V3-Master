import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";


export default async function AuditPage() {


  const supabase =
    await createSupabaseServerClient();



  const {
    data,
    error,
  } =
    await supabase
      .from("audit_logs")
      .select("*")
      .order(
        "created_at",
        {
          ascending:false,
        }
      )
      .limit(50);



  if(error){

    throw new Error(
      error.message
    );

  }



  return (
    <div>

      <h1>
        Audit Logs
      </h1>


      <pre>
        {
          JSON.stringify(
            data,
            null,
            2
          )
        }
      </pre>


    </div>
  );

}