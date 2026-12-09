import "../styles/homepage.css";
import { useNavigate } from "react-router-dom";



export default function Facepassinformation(){
     const history=useNavigate()
    return(
        <>
         <div className="card" onClick={()=>history("/face-registration")}>
            <h3>Register Face</h3>
            <p>Apply and register for face</p>
          </div>

          <div className="card" onClick={()=>history("/face-attendence")}>
            <h3>🍱 give attendece</h3>
            <p>provide attendece with your face</p>
          </div>



        </>
    )
}