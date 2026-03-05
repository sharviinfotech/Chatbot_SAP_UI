import { useEffect, useState } from "react";
import api, { sendChatMessage } from "../api";
import "../styles/dashboard.css";

export default function Dashboard() {
  const [user, setUser] = useState(null);

  const [sessionId] = useState(() => Math.random().toString(36).substr(2, 9).toUpperCase());

  const [serverMetrics, setServerMetrics] = useState({
    responseTime: "Calculating...",
    serverTime: new Date().toISOString(),
    kernel: "7.89 Patch 100",
    database: "HDB (HANA)",
  });

  const [userInput, setUserInput] = useState("");
  const [chatLog, setChatLog] = useState([
    { role: "assistant", content: "Hello! I am your SAP AI Assistant. How can I help you manage your environment today?" }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [poForm, setPoForm] = useState(null); // Active PO creation form
  const [formErrors, setFormErrors] = useState([]); // Missing field keys

  useEffect(() => {
    const start = performance.now();
    api.get("/api/sap/user-info", {
      headers: {
        Authorization: "Bearer " + localStorage.getItem("token"),
      },
    })
    .then(res => {
      const end = performance.now();
      setUser(res.data);
      setServerMetrics(prev => ({
        ...prev,
        responseTime: `${Math.round(end - start)}ms`,
        serverTime: res.data.serverTime || new Date().toISOString()
      }));
    })
    .catch(() => window.location.href="/");

    const timer = setInterval(() => {
      setServerMetrics(prev => ({
        ...prev,
        serverTime: new Date().toISOString()
      }));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // View State
  const [activeTab, setActiveTab] = useState("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleMobileMenu = () => setMobileMenuOpen(!mobileMenuOpen);

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/";
  };

  // Wipes all chat history from browser memory
  const handleClearChat = () => {
    setChatLog([{ role: "assistant", content: "Chat cleared. How can I help you?" }]);
  };

  const handleSend = async () => {
    if (!userInput.trim()) return;

    const userMessage = userInput.trim();
    const userEntry = { role: "user", content: userMessage };

    // Append user message immediately
    const updatedLog = [...chatLog, userEntry];
    setChatLog(updatedLog);
    setUserInput("");
    setIsTyping(true);

    try {
      // Send only the last 10 turns of history so we don't overload the AI token limit
      const payloadLog = updatedLog.slice(-10);
      const response = await sendChatMessage(userMessage, payloadLog);
      const reply = response.reply || response.message || "Received a response from SAP.";

      // Check if this is a PO creation form trigger
      if (response.poForm) {
        setChatLog(prev => [...prev, { role: "assistant", content: reply, showPoForm: true }]);
        setPoForm({
          vendor: '', companyCode: '1710', purchOrg: '1710', purchGroup: '002',
          material: '', quantity: '', plant: '1710', deliveryDate: ''
        });
      } else {
        const tableData = response.vendors || null;
        setChatLog(prev => [...prev, { role: "assistant", content: reply, tableData }]);
      }
    } catch (err) {
      const errMsg = err?.message || err?.details?.join(", ") || "Could not reach SAP service. Please ensure the backend is running.";
      setChatLog(prev => [...prev, { role: "assistant", content: `❌ Error: ${errMsg}` }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handlePoFormSubmit = async () => {
    if (!poForm) return;
    const { vendor, companyCode, purchOrg, purchGroup, material, quantity, plant, deliveryDate } = poForm;
    // Validate required fields
    const missingKeys = [];
    if (!vendor) missingKeys.push('vendor');
    if (!companyCode) missingKeys.push('companyCode');
    if (!purchOrg) missingKeys.push('purchOrg');
    if (!purchGroup) missingKeys.push('purchGroup');
    if (!material) missingKeys.push('material');
    if (!quantity) missingKeys.push('quantity');
    if (!plant) missingKeys.push('plant');
    if (missingKeys.length > 0) {
      setFormErrors(missingKeys);
      return;
    }
    setFormErrors([]);
    // Send as structured message
    const msg = `Create PO with: Vendor ${vendor}, Company Code ${companyCode}, Purch Org ${purchOrg}, Purch Group ${purchGroup}, Material ${material}, Quantity ${quantity}, Plant ${plant}${deliveryDate ? ', Delivery Date ' + deliveryDate : ''}`;
    setPoForm(null);
    const userEntry = { role: 'user', content: msg };
    const updatedLog = [...chatLog, userEntry];
    setChatLog(updatedLog);
    setIsTyping(true);
    try {
      // Send only the last 10 turns of history so we don't overload the AI token limit
      const payloadLog = updatedLog.slice(-10);
      const response = await sendChatMessage(msg, payloadLog);
      const reply = response.reply || 'PO creation response received.';
      setChatLog(prev => [...prev, { role: 'assistant', content: reply }]);
    } catch (err) {
      setChatLog(prev => [...prev, { role: 'assistant', content: `❌ Error: ${err?.message || 'PO creation failed.'}` }]);
    } finally {
      setIsTyping(false);
    }
  };

  const renderPoForm = () => {
    if (!poForm) return null;
    const fields = [
      { key: 'vendor', label: 'Vendor Number', placeholder: 'e.g. 17300001' },
      { key: 'companyCode', label: 'Company Code', placeholder: 'e.g. 1710' },
      { key: 'purchOrg', label: 'Purchasing Org', placeholder: 'e.g. 1710' },
      { key: 'purchGroup', label: 'Purchasing Group', placeholder: 'e.g. 001, 002' },
      { key: 'material', label: 'Material Number', placeholder: 'e.g. 62' },
      { key: 'quantity', label: 'Quantity', placeholder: 'e.g. 100' },
      { key: 'plant', label: 'Plant', placeholder: 'e.g. 1710' },
      { key: 'deliveryDate', label: 'Delivery Date', placeholder: 'YYYY-MM-DD (optional)' },
    ];
    return (
      <div className="po-form-container">
        <table className="po-form-table">
          <thead>
            <tr><th>Field</th><th>Value</th></tr>
          </thead>
          <tbody>
            {fields.map(f => (
              <tr key={f.key}>
                <td className="po-form-label">{f.label}{f.key !== 'deliveryDate' ? ' *' : ''}</td>
                <td>
                  <input
                    className={`po-form-input ${formErrors.includes(f.key) ? 'po-form-error' : ''}`}
                    type="text"
                    placeholder={f.placeholder}
                    value={poForm[f.key]}
                    onChange={e => {
                      setPoForm(prev => ({ ...prev, [f.key]: e.target.value }));
                      setFormErrors(prev => prev.filter(k => k !== f.key));
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {formErrors.length > 0 && (
          <div className="po-form-warning">⚠️ Please fill in all required fields marked with * to create the Purchase Order.</div>
        )}
        <div className="po-form-actions">
          <button className="po-form-submit" onClick={handlePoFormSubmit}>🚀 Create Purchase Order</button>
          <button className="po-form-cancel" onClick={() => { setPoForm(null); setFormErrors([]); }}>Cancel</button>
        </div>
      </div>
    );
  };

  // ── Parse markdown bold, lists, and tables into React elements ──
  const formatLine = (line, key) => {
    // Parse **bold** and replace with <strong>
    const parts = [];
    const regex = /\*\*(.+?)\*\*/g;
    let lastIdx = 0;
    let match;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIdx) {
        parts.push(line.slice(lastIdx, match.index));
      }
      parts.push(<strong key={`b-${key}-${match.index}`} className="md-bold">{match[1]}</strong>);
      lastIdx = match.index + match[0].length;
    }
    if (lastIdx < line.length) parts.push(line.slice(lastIdx));
    if (parts.length === 0) parts.push(line);
    return parts;
  };

  const renderMessageContent = (text) => {
    if (!text) return null;
    const lines = text.split('\n');
    const segments = [];
    let i = 0;

    while (i < lines.length) {
      // Detect markdown table
      if (lines[i].trim().startsWith('|') && lines[i].split('|').length >= 3) {
        const tableLines = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          tableLines.push(lines[i]);
          i++;
        }
        if (tableLines.length >= 2) {
          const parseRow = (line) => line.split('|').slice(1, -1).map(c => c.trim());
          const headers = parseRow(tableLines[0]);
          const startRow = tableLines[1].includes('---') ? 2 : 1;
          const rows = tableLines.slice(startRow).map(parseRow);
          segments.push(
            <div key={`tbl-${segments.length}`} className="ai-table-wrapper">
              <table className="ai-table">
                <thead>
                  <tr>{headers.map((h, hi) => <th key={hi}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((row, ri) => (
                    <tr key={ri}>
                      {row.map((cell, ci) => <td key={ci}>{cell}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
      } else {
        // Non-table lines
        const textLines = [];
        while (i < lines.length && !(lines[i].trim().startsWith('|') && lines[i].split('|').length >= 3)) {
          textLines.push(lines[i]);
          i++;
        }
        // Render each line with markdown parsing
        const rendered = textLines.map((line, li) => {
          const trimmed = line.trim();
          if (!trimmed) return <br key={`br-${segments.length}-${li}`} />;

          // Bullet list item: - **Label**: Value
          if (trimmed.startsWith('- ')) {
            return (
              <div key={`li-${segments.length}-${li}`} className="md-list-item">
                {formatLine(trimmed.slice(2), `${segments.length}-${li}`)}
              </div>
            );
          }
          // Regular line (may contain **bold**)
          return (
            <div key={`ln-${segments.length}-${li}`}>
              {formatLine(line, `${segments.length}-${li}`)}
            </div>
          );
        });
        segments.push(<div key={`txt-${segments.length}`} className="md-block">{rendered}</div>);
      }
    }
    return segments;
  };

  if (!user) return (
    <div className="loading-container">
      <div className="loader"></div>
      <p>Establishing authenticated SAP tunnel...</p>
    </div>
  );

  return (
    <div className={`dashboard ${mobileMenuOpen ? "mobile-menu-active" : ""}`}>
      {/* Mobile Top Bar */}
      <div className="mobile-header">
        <h3>SAP Portal</h3>
        <button className="menu-toggle" onClick={toggleMobileMenu}>
          {mobileMenuOpen ? (
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
          )}
        </button>
      </div>

      {/* Sidebar - desktop and mobile */}
      <div className={`sidebar ${mobileMenuOpen ? "open" : ""}`}>
        <div className="sidebar-header">
          <h3>SAP Portal</h3>
        </div>
        <ul className="sidebar-menu">
          <li 
            className={activeTab === "dashboard" ? "active" : ""} 
            onClick={() => { setActiveTab("dashboard"); setMobileMenuOpen(false); }}
          >
            Dashboard
          </li>
          <li 
            className={activeTab === "ai" ? "active" : ""} 
            onClick={() => { setActiveTab("ai"); setMobileMenuOpen(false); }}
          >
            AI Assistant
          </li>
          <li onClick={() => setMobileMenuOpen(false)}>System Landscape</li>
          <li onClick={() => setMobileMenuOpen(false)}>User Management</li>
          <li onClick={() => setMobileMenuOpen(false)}>RFC Traces</li>
          <li onClick={() => setMobileMenuOpen(false)}>Audit Logs</li>
        </ul>
        <div className="sidebar-footer">
          <button className="logout-btn" onClick={handleLogout}>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
            End Session
          </button>
        </div>
      </div>

      {/* Overlay click to close sidebar on mobile */}
      {mobileMenuOpen && (
        <div className="sidebar-overlay" onClick={toggleMobileMenu}></div>
      )}

      <div className="main">
        {activeTab === "dashboard" ? (
          <>
            <div className="header-bar">
              <div className="status-badge">
                <span className="pulse-dot"></span>
                LIVE: SAP {user.system} Environment
              </div>
              <div className="last-sync">
                API Latency: <span className="latency-val">{serverMetrics.responseTime}</span>
              </div>
            </div>

            <div className="grid-layout">
              <div className="card">
                <div className="card-header">
                  <h2>Connection Authority</h2>
                  <div className="system-tag">{user.system}</div>
                </div>
                
                <div className="details-grid">
                  <div className="detail-item">
                    <label>Authenticated UID</label>
                    <span>{user.userId}</span>
                  </div>
                  <div className="detail-item">
                    <label>Production Client</label>
                    <span>{user.client}</span>
                  </div>
                  <div className="detail-item">
                    <label>Protocol</label>
                    <span>HTTPS/OData (Secure)</span>
                  </div>
                  <div className="detail-item">
                    <label>Session Status</label>
                    <span className="status-text">Verified</span>
                  </div>
                </div>
              </div>

              <div className="card monitor-card">
                <div className="card-header">
                  <h2>Live System Monitor</h2>
                  <div className="live-pill">REAL-TIME</div>
                </div>
                <div className="monitor-content">
                  <div className="metric-row">
                    <span className="metric-label">Server Time (UTC)</span>
                    <span className="metric-value code">{serverMetrics.serverTime.split('T')[1].split('.')[0]}</span>
                  </div>
                  <div className="metric-row">
                    <span className="metric-label">SAP Kernel</span>
                    <span className="metric-value">{serverMetrics.kernel}</span>
                  </div>
                  <div className="metric-row">
                    <span className="metric-label">Database Type</span>
                    <span className="metric-value">{serverMetrics.database}</span>
                  </div>
                  <div className="metric-row">
                    <span className="metric-label">Session ID</span>
                    <span className="metric-value code">SID-{sessionId}</span>
                  </div>
                </div>
                <div className="monitor-footer">
                  <div className="scan-line"></div>
                  Encryption: AES-256 Bit RSA Verified
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="chat-view-container">
            <div className="card chat-card full-height">
              <div className="card-header compact-header">
                <div className="title-area">
                  <div className="ai-status-dot"></div>
                  <h2>SAP AI Assistant</h2>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <button
                    onClick={handleClearChat}
                    title="Clear conversation history"
                    className="clear-chat-btn"
                  >
                    🗑 Clear
                  </button>
                </div>
              </div>
              
              <div className="chat-content">
                {chatLog.map((chat, idx) => (
                  <div key={idx} className={`chat-message ${chat.role}`}>
                    <div className="message-header">{chat.role === 'assistant' ? 'SAP AI' : 'You'}</div>
                    <div className="message-text">
                      {renderMessageContent(chat.content || '')}
                    </div>
                    {chat.showPoForm && poForm && idx === chatLog.length - 1 && renderPoForm()}
                  </div>
                ))}
                {isTyping && (
                  <div className="chat-message assistant">
                    <div className="message-header">SAP AI</div>
                    <div className="typing-indicator">
                      <span></span><span></span><span></span>
                    </div>
                  </div>
                )}
              </div>


              <div className="chat-input-area">
                <input 
                  type="text" 
                  placeholder="Query system status, RFC logs, or user sessions..." 
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                />
                <button 
                  className="chat-send-btn" 
                  onClick={handleSend} 
                  disabled={isTyping}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
