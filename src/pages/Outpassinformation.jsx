import "../styles/homepage.css";
import { useNavigate } from "react-router-dom";



export default function Outpassinformation(){
     const history=useNavigate()
    return(
        <>
         <div className="card" onClick={()=>history("/outpass-form")}>
            <h3>📄 Apply Outpass</h3>
            <p>Apply and approve outpasses digitally.</p>
          </div>

          <div className="card" onClick={()=>history("/outpass-status")}>
            <h3>🍱 check status of outpass</h3>
            <p>Track outpass status</p>
          </div>

          <div className="request-pass-card" onClick={()=>history("/class-leave-form")}>
            <h3>🚶 Apply Request Pass</h3>
            <p>Request leave from class for events and college activities.</p>
          </div>

          <div className="request-pass-card" onClick={()=>history("/class-leave-status")}>
            <h3>🧾 Check Class Leave Status</h3>
            <p>Track your class leave approval progress.</p>
          </div>

        </>
    )
}