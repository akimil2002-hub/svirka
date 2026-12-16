import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export function Home() {
  const nav = useNavigate()
  const [code, setCode] = useState('')
  return (
    <main className="page center">
      <h1 className="big-title">Svirka</h1>
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (code.length === 4) nav(`/s/${code}`)
        }}
      >
        <label className="label">Kod svirke</label>
        <input
          className="input code-input"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={4}
          placeholder="0000"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
        <button className="btn primary" disabled={code.length !== 4}>Uđi u svirku</button>
      </form>
      <button className="btn secondary" onClick={() => nav('/vodja')}>Ja sam vođa</button>
    </main>
  )
}
