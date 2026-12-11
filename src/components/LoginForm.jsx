import { useState } from "react"

function LoginForm({onLogin}) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false)

    async function handleLogin(email, password) {
        try {
            setError(null)
            setLoading(true)
            const res = await fetch(`http://localhost:3000/auth/login`, {
                method: 'POST',
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: email, password: password })
            })
            const saved = await res.json()
            console.log(saved)
            if (!res.ok) {
                throw new Error(saved.error)
            }
            localStorage.setItem("token", saved.token)
            onLogin(saved.token)
        }
        catch (error) {
            setError(error);
            console.error(error);
        }
        finally { 
            setLoading(false)
        }
    }

    return (
        <div>
            <form onSubmit={(e) => {
                e.preventDefault()
                handleLogin(email, password)
            }}>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button  type="submit" disabled={loading}>Login</button>

            </form>
            {error && <p>{error.message}</p>}
        </div>
    )
}

export default LoginForm
