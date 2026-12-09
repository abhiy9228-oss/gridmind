import "../styles/homepage.css";
import { useNavigate } from "react-router-dom";



export default function Namazpassinformation(){
     const history=useNavigate()
    return(
        <>
         <div className="card" onClick={()=>history("/namazpass-form")}>
            <h3>📄 Apply NAMAZ PASS</h3>
            <p>Apply NAMAZ outpasses digitally.</p>
          </div>

          <div className="card" onClick={()=>history("/namazpass-status")}>
            <h3>🍱 check status of Namazpass</h3>
            <p>Track NAMAZ outpass status</p>
          </div>



        </>
    )
}