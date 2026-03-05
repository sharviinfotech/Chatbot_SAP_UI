import { useState } from "react";
import { loginToSAP } from "../api";
import "../styles/Login.css";
import logo from "../assets/logo.png";

export default function Login() {
  const [form, setForm] = useState({
    system: "",
    client: "100",
    userId: "",
    password: "",
    language: "EN",
  });

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const login = async () => {
    try {
      await loginToSAP(form);
      window.location.href = "/dashboard";
    } catch (err) {
      alert(err.message || "Login failed");
    }
  };

  return (
    <div className="login-page">
      
      {/* LEFT SIDE */}
      <div className="login-left">
        <div className="login-card">
          <h2>SAP Authentication</h2>
          <p className="subtitle">Enter your SAP system credentials</p>

          <label>SAP System</label>
          <select name="system" onChange={handleChange}>
            <option value="">Select SAP system</option>
            <option value="PRD">Production (PRD)</option>
            <option value="QAS">Quality (QAS)</option>
            <option value="DEV">Development (DEV)</option>
          </select>

          <div className="row">
            <div>
              <label>Client</label>
              <input
                name="client"
                value={form.client}
                onChange={handleChange}
              />
            </div>

            <div>
              <label>Language</label>
              <select name="language" onChange={handleChange}>
                <option value="EN">English</option>
                <option value="DE">German</option>
              </select>
            </div>
          </div>

          <label>User ID</label>
          <input
            name="userId"
            placeholder="Enter SAP User ID"
            onChange={handleChange}
          />

          <label>Password</label>
          <input
            type="password"
            name="password"
            placeholder="Enter Password"
            onChange={handleChange}
          />

          <button onClick={login}>Sign In</button>
        </div>
      </div>

      {/* RIGHT SIDE */}
      <div className="login-right">
        <div className="brand-container">
          <img src={logo} alt="Company Logo" />
          <h1>Sharvi Infotech</h1>
          <p>Enterprise SAP Access Portal</p>
        </div>
      </div>

    </div>
  );
}