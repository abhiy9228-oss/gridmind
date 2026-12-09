import "../styles/homepage.css";
import { useNavigate } from "react-router-dom";



export default function Lunchpassinformation(){
     const history=useNavigate()
    return(
        <>
         <div className="card" onClick={()=>history("/lunchpass-form")}>
            <h3>📄 Apply Lunchpass</h3>
            <p>Apply and approve lunch digitally.</p>
          </div>

          <div className="card" onClick={()=>history("/lunchpass-pass-status")}>
            <h3>🍱 show lunch pass</h3>
            <p>show lunch pass qr</p>
          </div>



        </>
    )
}