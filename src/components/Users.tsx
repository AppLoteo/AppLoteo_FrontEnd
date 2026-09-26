// @ts-nocheck
import { useNavigate } from "react-router-dom";
import './Users.css';

function Users({ setView }: { setView: (view: string) => void }) {
    const navigate = useNavigate();

    return (
        <section className="users-container">

            <h1>Sección Usuarios en construcción</h1>

        </section>
    )
}

export default Users