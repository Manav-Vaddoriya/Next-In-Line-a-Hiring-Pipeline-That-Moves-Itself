import React, { useState, useEffect, useRef } from 'react';
import { 
  Briefcase, RefreshCw, Users, Activity, Clock, ShieldCheck, 
  Target, FileText, Zap, CheckCircle, Database, AlertCircle, 
  PlayCircle, UserPlus, LogOut, XCircle, RotateCcw
} from 'lucide-react';

export default function PipelineDemoDashboard() {
  const [isSetup, setIsSetup] = useState(false);
  const [configTitle, setConfigTitle] = useState('Senior Backend Engineer');
  const [configCapacity, setConfigCapacity] = useState(3);
  const [configPenalty, setConfigPenalty] = useState(5);

  const CAPACITY = configCapacity;
  const PENALTY_RANK = configPenalty;

  const [metrics, setMetrics] = useState({
    totalApplicants: 0,
    activeSlots: 0,
    waitlisted: 0,
    promotionsToday: 0,
    decaysToday: 0
  });

  const [activeUsers, setActiveUsers] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [logs, setLogs] = useState([]);
  const [isAutoDemoRunning, setIsAutoDemoRunning] = useState(false);
  const logsEndRef = useRef(null);

  // Helper ID generator
  const genId = () => Math.random().toString(36).substr(2, 6).toUpperCase();
  const getTimestamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const addLog = (event, desc, type = 'info') => {
    setLogs(prev => [...prev, { id: genId(), time: getTimestamp(), event, desc, type }]);
  };

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Derived DB Views
  const dbJobState = {
    capacity: CAPACITY,
    activeCount: activeUsers.length,
    waitlistCount: waitlist.length
  };

  const dbAppsState = [
    ...activeUsers.map(u => ({ id: u.id, status: 'ACTIVE', rank: 'N/A' })),
    ...waitlist.map(u => ({ id: u.id, status: 'WAITLISTED', rank: u.rank }))
  ].slice(0, 10);

  // Core Orchestration Methods
  const addApplicant = (source = 'UI') => {
    setMetrics(m => ({ ...m, totalApplicants: m.totalApplicants + 1 }));
    const newApp = { id: `CAND-${genId()}`, appliedAt: getTimestamp() };
    
    setActiveUsers(prevActive => {
      if (prevActive.length < CAPACITY) {
        addLog(`Applicant Applied (${source})`, `User ${newApp.id} secured active slot directly`, 'success');
        setMetrics(m => ({ ...m, activeSlots: m.activeSlots + 1 }));
        return [...prevActive, { ...newApp, status: 'ACTIVE' }];
      } else {
        addLog(`Applicant Applied (${source})`, `User ${newApp.id} capacity full, routed to waitlist`, 'warn');
        setWaitlist(prevWait => {
          const updated = [...prevWait, { ...newApp, status: 'WAITLISTED', rank: prevWait.length + 1 }];
          setMetrics(m => ({ ...m, waitlisted: updated.length }));
          return updated;
        });
        return prevActive;
      }
    });
  };

  const promoteNext = () => {
    setWaitlist(prevWait => {
      if (prevWait.length === 0) return prevWait;
      const [nextUser, ...newWaitlist] = prevWait;
      
      const updatedWaitlist = newWaitlist.map((u, i) => ({ ...u, rank: i + 1 }));
      
      setActiveUsers(prevActive => {
        if (prevActive.length < CAPACITY) {
          addLog('Queue Promoted', `Candidate ${nextUser.id} advanced from rank 1 to ACTIVE`, 'system');
          setMetrics(m => ({ 
            ...m, 
            activeSlots: prevActive.length + 1, 
            waitlisted: updatedWaitlist.length,
            promotionsToday: m.promotionsToday + 1
          }));
          return [...prevActive, { ...nextUser, status: 'ACTIVE' }];
        }
        return prevActive; // Failsafe
      });
      return updatedWaitlist;
    });
  };

  const removeActive = (targetId, reason) => {
    setActiveUsers(prev => {
      const remaining = prev.filter(u => u.id !== targetId);
      addLog(`Candidate Exited (${reason})`, `Slot released from ${targetId}`, 'info');
      setMetrics(m => ({ ...m, activeSlots: remaining.length }));
      return remaining;
    });
    // Immediately cascade promotion organically
    setTimeout(() => promoteNext(), 500);
  };

  const decayUser = (targetId = null) => {
    const userToDecay = targetId 
      ? activeUsers.find(u => u.id === targetId)
      : activeUsers[activeUsers.length - 1]; // Fallback to grabbing latest

    if (!userToDecay) {
      addLog('Decay Failed', 'No active candidate found to timeout.', 'error');
      return;
    }

    removeActive(userToDecay.id, 'No-ACK Timeout');

    setTimeout(() => {
      addLog('Penalty Requeue', `${userToDecay.id} decayed by +${PENALTY_RANK} ranks`, 'error');
      setMetrics(m => ({ ...m, decaysToday: m.decaysToday + 1 }));
      
      setWaitlist(prevWait => {
        const newRank = Math.min(prevWait.length + PENALTY_RANK, prevWait.length + 1);
        const updatedWaitlist = [...prevWait];
        updatedWaitlist.splice(newRank - 1, 0, { ...userToDecay, status: 'WAITLISTED' });
        
        // Normalize ranks
        const finalWaitlist = updatedWaitlist.map((u, i) => ({ ...u, rank: i + 1 }));
        setMetrics(m => ({ ...m, waitlisted: finalWaitlist.length }));
        return finalWaitlist;
      });
    }, 600);
  };

  const simulateBulk = () => {
    for (let i = 0; i < 20; i++) {
       setTimeout(() => addApplicant('Bulk System'), i * 50);
    }
  };

  const resetDemo = () => {
    setMetrics({ totalApplicants: 0, activeSlots: 0, waitlisted: 0, promotionsToday: 0, decaysToday: 0 });
    setActiveUsers([]);
    setWaitlist([]);
    setLogs([]);
    setIsAutoDemoRunning(false);
    addLog('System Reset', 'Pipeline completely purged and re-initialized.', 'system');
  };

  const runAutoDemo = async () => {
    if (isAutoDemoRunning) return;
    setIsAutoDemoRunning(true);
    resetDemo();

    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    await sleep(500);
    addLog('Demo Initiated', 'Engaging automated investor-showcase sequence', 'system');
    
    // 1. Add applicants
    await sleep(1000);
    for(let i=0; i<5; i++) { addApplicant('AutoDemo'); await sleep(300); }
    
    // 2. Hire one
    await sleep(2000);
    if(activeUsers.length > 0) removeActive(activeUsers.current?.[0]?.id || 'CAND-AUTO', 'Hired');
    
    // Wait for auto-promotion to visually finish
    await sleep(2500);
    
    // 3. No ACK decay
    decayUser();
    
    await sleep(3000);
    addLog('Demo Concluded', 'Showcase sequence finished gracefully.', 'system');
    setIsAutoDemoRunning(false);
  };

  const capacityPercent = (metrics.activeSlots / CAPACITY) * 100;
  const isFull = metrics.activeSlots >= CAPACITY;

  if (!isSetup) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 text-slate-200 selection:bg-blue-500 font-sans">
        <div className="bg-slate-800 p-8 rounded-2xl shadow-2xl border border-slate-700 max-w-md w-full animate-in fade-in zoom-in-95 duration-300">
          <div className="flex items-center gap-3 mb-6">
            <Briefcase className="text-blue-500" size={32} />
            <h1 className="text-2xl font-black text-white tracking-tight">Configure Demo</h1>
          </div>
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase tracking-wider">Job Title</label>
              <input type="text" value={configTitle} onChange={e => setConfigTitle(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase tracking-wider">Active Capacity Slots</label>
              <input type="number" value={configCapacity} onChange={e => setConfigCapacity(Number(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition" min="1" max="50" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase tracking-wider">Decay Penalty Rank</label>
              <input type="number" value={configPenalty} onChange={e => setConfigPenalty(Number(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition" min="1" />
            </div>
            <button onClick={() => setIsSetup(true)} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3.5 rounded-xl transition mt-6 flex justify-center items-center gap-2 shadow-lg shadow-blue-900/20">
              <PlayCircle size={20} /> Launch Dashboard Server
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-slate-900 text-slate-200 p-4 font-sans selection:bg-blue-500 selection:text-white">
      <div className="max-w-[1600px] mx-auto space-y-4">
        
        {/* TOP DEMO CONTROLS (Floating Header Bar) */}
        <div className="bg-slate-800 rounded-xl p-3 border border-slate-700 flex flex-wrap gap-2 shadow-lg mb-6 sticky top-2 z-50">
          <button onClick={() => addApplicant('UI')} disabled={isAutoDemoRunning} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded font-bold transition disabled:opacity-50">
            <UserPlus size={18} /> Add Applicant
          </button>
          <button onClick={simulateBulk} disabled={isAutoDemoRunning} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded font-bold transition disabled:opacity-50">
            <Users size={18} /> Sim Bulk 20
          </button>
          <button onClick={() => activeUsers.length && removeActive(activeUsers[0].id, 'Manual Exit')} disabled={isAutoDemoRunning || !activeUsers.length} className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded font-bold transition disabled:opacity-50">
            <LogOut size={18} /> Trigger Exit
          </button>
          <button onClick={() => decayUser()} disabled={isAutoDemoRunning || !activeUsers.length} className="flex items-center gap-2 bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded font-bold transition disabled:opacity-50">
            <AlertCircle size={18} /> Sim No-ACK
          </button>
          <div className="flex-1"></div>
          <button onClick={runAutoDemo} disabled={isAutoDemoRunning} className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-900 px-4 py-2 rounded font-black transition animate-pulse disabled:opacity-50 disabled:animate-none">
            <PlayCircle size={18} /> Auto Demo
          </button>
        </div>

        {/* 1. Header Card */}
        <div className="bg-slate-800 shadow-xl rounded-2xl p-6 border border-slate-700 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-black flex items-center gap-3 text-white mb-2 tracking-tight">
              <Briefcase className="text-blue-400" size={32} /> {configTitle}
            </h1>
            <span className="bg-slate-700 text-slate-300 font-mono text-xs px-3 py-1 rounded border border-slate-600 uppercase tracking-widest">
              Live Mock Simulation Server
            </span>
          </div>
          <button onClick={resetDemo} className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg font-medium transition">
            <RotateCcw size={16} /> Reset
          </button>
        </div>

        {/* 2. KPI Grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-slate-800 border border-slate-700 p-5 rounded-2xl shadow">
            <div className="text-slate-400 text-xs font-bold flex items-center gap-2 mb-2 uppercase tracking-widest"><Users size={14}/> Total</div>
            <div className="text-3xl font-black">{metrics.totalApplicants}</div>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-5 rounded-2xl shadow">
            <div className="text-green-400 text-xs font-bold flex items-center gap-2 mb-2 uppercase tracking-widest"><CheckCircle size={14}/> Active</div>
            <div className="text-3xl font-black text-green-400">{metrics.activeSlots} <span className="text-lg text-slate-500">/ {CAPACITY}</span></div>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-5 rounded-2xl shadow">
            <div className="text-orange-400 text-xs font-bold flex items-center gap-2 mb-2 uppercase tracking-widest"><Clock size={14}/> Waiting</div>
            <div className="text-3xl font-black text-orange-400">{metrics.waitlisted}</div>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-5 rounded-2xl shadow">
            <div className="text-blue-400 text-xs font-bold flex items-center gap-2 mb-2 uppercase tracking-widest"><Zap size={14}/> Promoted</div>
            <div className="text-3xl font-black text-blue-400">{metrics.promotionsToday}</div>
          </div>
          <div className="bg-slate-800 border border-slate-700 p-5 rounded-2xl shadow">
            <div className="text-rose-400 text-xs font-bold flex items-center gap-2 mb-2 uppercase tracking-widest"><AlertCircle size={14}/> Decayed</div>
            <div className="text-3xl font-black text-rose-400">{metrics.decaysToday}</div>
          </div>
        </div>

        {/* 3. Pipeline Visualization */}
        <div className="bg-slate-800 border border-slate-700 p-6 rounded-2xl shadow-xl">
          <div className="flex justify-between items-end mb-3">
            <div className="text-lg font-black tracking-wide text-white">Pipeline Saturation</div>
            <div className={`font-black tracking-widest text-sm uppercase ${isFull ? 'text-green-400' : 'text-blue-400'}`}>
              {metrics.activeSlots} Active / {CAPACITY} Capacity • {metrics.waitlisted} Queue
            </div>
          </div>
          <div className="w-full bg-slate-900 rounded-full h-6 border border-slate-700 overflow-hidden relative shadow-inner">
            <div 
              className={`h-full rounded-r-full transition-all duration-700 ease-out ${isFull ? 'bg-green-500' : 'bg-blue-500'}`}
              style={{ width: `${Math.max(capacityPercent, 2)}%` }}
            ></div>
          </div>
        </div>

        {/* 4. MAIN INTERACTIVE AREA (4 columns) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 h-[600px]">
          
          {/* Column 1: Active Roster */}
          <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-xl flex flex-col h-full overflow-hidden">
            <div className="bg-slate-900/50 px-5 py-4 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-black text-green-400 flex items-center gap-2 tracking-wide uppercase">
                <CheckCircle size={18} /> Active Roster
              </h2>
            </div>
            <div className="p-4 flex-1 overflow-y-auto space-y-3 custom-scrollbar">
              {activeUsers.length === 0 ? <div className="text-slate-500 italic text-center py-8 text-sm">No active slots filled</div> : null}
              {activeUsers.map(user => (
                <div key={user.id} className="bg-slate-700 border border-slate-600 p-4 rounded-xl shadow transition-all hover:border-slate-500 group animate-in fade-in slide-in-from-left-4">
                  <div className="flex justify-between items-center mb-3">
                    <span className="font-mono text-sm font-bold text-white">{user.id}</span>
                    <span className="text-[10px] font-black bg-green-900/50 text-green-400 px-2 py-1 roundeduppercase border border-green-800">ACTIVE</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-4 opacity-50 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => removeActive(user.id, 'Hired')} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-1.5 rounded transition">Hire</button>
                    <button onClick={() => removeActive(user.id, 'Rejected')} className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold py-1.5 rounded transition">Reject</button>
                    <button onClick={() => decayUser(user.id)} className="bg-slate-600 hover:bg-slate-500 text-white text-xs font-bold py-1.5 rounded transition shadow-inner">Decay</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Column 2: Waitlist Queue */}
          <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-xl flex flex-col h-full overflow-hidden">
            <div className="bg-slate-900/50 px-5 py-4 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-black text-orange-400 flex items-center gap-2 tracking-wide uppercase">
                <Clock size={18} /> Waitlist Queue
              </h2>
              <span className="text-xs bg-slate-700 text-slate-300 font-bold px-2 py-1 rounded">{waitlist.length}</span>
            </div>
            <div className="p-4 flex-1 overflow-y-auto space-y-3 custom-scrollbar">
              {waitlist.length === 0 ? <div className="text-slate-500 italic text-center py-8 text-sm">Waitlist empty</div> : null}
              {waitlist.slice(0,10).map((user, i) => (
                <div key={user.id} className={`p-4 border rounded-xl flex flex-col gap-3 transition-all animate-in fade-in slide-in-from-bottom-2 ${i===0 ? 'bg-orange-900/20 border-orange-700 shadow-inner' : 'bg-slate-700 border-slate-600'}`}>
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded flex items-center justify-center font-black text-xs ${i===0 ? 'bg-orange-500 text-white' : 'bg-slate-600 text-slate-300'}`}>{user.rank}</div>
                      <span className="font-mono text-sm font-bold text-slate-200">{user.id}</span>
                    </div>
                    {i === 0 && <span className="text-[10px] font-black text-orange-400 uppercase tracking-widest animate-pulse">NEXT</span>}
                  </div>
                  {i === 0 && (
                     <div className="flex gap-2">
                       <button onClick={promoteNext} disabled={isFull} className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-600 disabled:text-slate-400 text-white text-xs font-bold py-1.5 rounded transition">Force Promote</button>
                     </div>
                  )}
                </div>
              ))}
              {waitlist.length > 10 && <div className="text-center text-xs text-slate-500 font-bold py-2 border-t border-dashed border-slate-700">+{waitlist.length - 10} more in DB</div>}
            </div>
          </div>

          {/* Column 3: Live System Logs */}
          <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-xl flex flex-col h-full overflow-hidden">
             <div className="bg-slate-900/50 px-5 py-4 border-b border-slate-700 flex justify-between items-center">
              <h2 className="font-black text-blue-400 flex items-center gap-2 tracking-wide uppercase">
                <Activity size={18} /> Event Stream
              </h2>
            </div>
            <div className="p-4 flex-1 overflow-y-auto space-y-3 custom-scrollbar font-mono text-xs">
               {logs.length === 0 ? <div className="text-slate-500 italic text-center py-8">Awaiting events...</div> : null}
               {logs.map(log => {
                 const colors = {
                   success: 'text-green-400 border-green-900',
                   system: 'text-blue-400 border-blue-900',
                   error: 'text-rose-400 border-rose-900',
                   info: 'text-slate-300 border-slate-700',
                   warn: 'text-amber-400 border-amber-900'
                 };
                 return (
                   <div key={log.id} className={`bg-slate-900 border-l-2 p-3 rounded-r-lg shadow animate-in fade-in slide-in-from-right-4 ${colors[log.type]}`}>
                     <div className="flex justify-between items-start mb-1">
                       <span className="font-bold uppercase tracking-wider">{log.event}</span>
                       <span className="text-slate-600">{log.time}</span>
                     </div>
                     <p className="text-slate-400 opacity-80">{log.desc}</p>
                   </div>
                 )
               })}
               <div ref={logsEndRef} />
            </div>
          </div>

          {/* Column 4: Database Visualizer */}
          <div className="bg-[#0f111a] border border-slate-700 rounded-2xl shadow-xl flex flex-col h-full overflow-hidden font-mono">
            <div className="bg-slate-900/50 px-5 py-4 border-b border-slate-800 flex justify-between items-center">
              <h2 className="font-black text-purple-400 flex items-center gap-2 tracking-wide uppercase">
                <Database size={18} /> MongoDB View
              </h2>
            </div>
            <div className="p-4 flex-1 overflow-y-auto text-[11px] text-slate-300 custom-scrollbar space-y-4">
              
              <div>
                <div className="text-purple-400 font-bold mb-1">// jobs_collection</div>
                <pre className="bg-black/50 p-3 rounded-lg border border-slate-800 overflow-x-auto text-green-300">
                  {JSON.stringify(dbJobState, null, 2)}
                </pre>
              </div>

              <div>
                <div className="text-purple-400 font-bold mb-1">// applications_collection (top 10)</div>
                <pre className="bg-black/50 p-3 rounded-lg border border-slate-800 overflow-x-auto text-amber-300">
                  {JSON.stringify(dbAppsState, null, 2)}
                </pre>
              </div>

            </div>
          </div>

        </div>

      </div>

      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #334155; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #475569; }
      `}} />
    </div>
  );
}
