import React from 'react';
import { 
  Briefcase, 
  RefreshCw, 
  Users, 
  Activity, 
  Clock, 
  ArrowRight, 
  CheckCircle, 
  AlertTriangle, 
  ShieldCheck, 
  Zap, 
  Target, 
  FileText 
} from 'lucide-react';

const metrics = {
  totalApplicants: 100,
  activeSlots: 3,
  maxCapacity: 3,
  waitlisted: 97,
  promotionsToday: 12
};

const activeUsers = [
  { id: 'usr_8921x', appliedAt: '10 mins ago', status: 'ACTIVE', note: '' },
  { id: 'usr_1049b', appliedAt: '2 hours ago', status: 'ACTIVE', note: 'Exiting soon. Slot will open.' },
  { id: 'usr_5512p', appliedAt: '1 day ago', status: 'ACTIVE', note: '' }
];

const waitlist = [
  { rank: 1, id: 'usr_9921z', status: 'NEXT TO PROMOTE', isNext: true },
  { rank: 2, id: 'usr_4412v', status: 'WAITING', isNext: false },
  { rank: 3, id: 'usr_1192q', status: 'WAITING', isNext: false }
];

const timeline = [
  { time: '09:00', event: 'Candidate hired', desc: 'Active slot released' },
  { time: '09:01', event: 'Queue #1 promoted', desc: 'Auto-fill pipeline triggered' },
  { time: '09:05', event: 'No ACK timeout', desc: 'User failed 24hr response window' },
  { time: '09:06', event: 'Requeued + penalty', desc: 'Moved to Waitlist position 97' },
  { time: '09:07', event: 'Queue #2 promoted', desc: 'Cascade auto-fill resumed' }
];

const features = [
  { title: 'Race Condition-Free', icon: ShieldCheck, desc: 'Atomically locks slot conditions via boundary transactions' },
  { title: 'Automated Promotion Engine', icon: Zap, desc: 'Fills ACTIVE slots instantly via zero-latency cascades' },
  { title: 'Penalty Requeue Logic', icon: Target, desc: 'Drops unacknowledged candidates naturally to timeline depths' },
  { title: 'Full Audit Trail', icon: FileText, desc: 'Event-sourced transition history mapped intrinsically' }
];

// Reusable micro-component for cards
const Card = ({ children, className = '' }) => (
  <div className={`bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden ${className}`}>
    {children}
  </div>
);

export default function PipelineDashboard() {
  const isFull = metrics.activeSlots >= metrics.maxCapacity;
  const capacityPercent = (metrics.activeSlots / metrics.maxCapacity) * 100;

  return (
    <div className="w-full min-h-screen bg-slate-50 text-slate-800 p-4 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* 1. Header Card */}
        <Card className="p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-extrabold flex items-center gap-3 text-slate-900 mb-2">
              <Briefcase className="text-blue-600" size={32} /> Senior Backend Engineer
            </h1>
            <span className="bg-slate-100 text-slate-600 font-mono text-sm px-3 py-1 rounded-md font-medium border border-slate-200">
              Job ID: 69e352dc74acc779f3ce9705
            </span>
          </div>
          <button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg shadow-sm font-medium transition-colors">
            <RefreshCw size={18} /> Sync Pipeline
          </button>
        </Card>

        {/* 2. KPI Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-5 flex flex-col justify-center">
            <div className="text-slate-500 text-sm font-semibold flex items-center gap-2 mb-1 uppercase tracking-wider">
              <Users size={16} /> Total Applicants
            </div>
            <div className="text-3xl font-black text-slate-900">{metrics.totalApplicants}</div>
          </Card>
          
          <Card className="p-5 flex flex-col justify-center">
            <div className="text-slate-500 text-sm font-semibold flex items-center gap-2 mb-1 uppercase tracking-wider">
              <CheckCircle size={16} className="text-green-600" /> Active Slots
            </div>
            <div className="text-3xl font-black text-slate-900">
              {metrics.activeSlots} <span className="text-xl text-slate-400 font-medium">/ {metrics.maxCapacity}</span>
            </div>
          </Card>

          <Card className="p-5 flex flex-col justify-center">
            <div className="text-slate-500 text-sm font-semibold flex items-center gap-2 mb-1 uppercase tracking-wider">
              <Clock size={16} className="text-orange-500" /> Waitlisted
            </div>
            <div className="text-3xl font-black text-slate-900">{metrics.waitlisted}</div>
          </Card>

          <Card className="p-5 flex flex-col justify-center">
            <div className="text-slate-500 text-sm font-semibold flex items-center gap-2 mb-1 uppercase tracking-wider">
              <Activity size={16} className="text-blue-500" /> Promotions Today
            </div>
            <div className="text-3xl font-black text-slate-900">{metrics.promotionsToday}</div>
          </Card>
        </div>

        {/* 3. Capacity Progress Card */}
        <Card className="p-6">
          <div className="flex justify-between items-end mb-3">
            <div>
              <h2 className="text-lg font-bold text-slate-800">Pipeline Capacity</h2>
              <p className="text-sm text-slate-500 mt-1">
                Waitlisted applicants automatically promote when slots clear
              </p>
            </div>
            <div className={`font-black text-lg ${isFull ? 'text-green-600' : 'text-blue-600'}`}>
              {metrics.activeSlots} / {metrics.maxCapacity} Filled
            </div>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-4 border border-slate-200 overflow-hidden relative">
            <div 
              className={`h-full rounded-full transition-all duration-1000 ${isFull ? 'bg-green-500' : 'bg-blue-500'}`}
              style={{ width: `${capacityPercent}%` }}
            ></div>
          </div>
        </Card>

        {/* 4. Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Column 1: Active Roster */}
          <Card className="flex flex-col h-full">
            <div className="bg-green-50 px-5 py-4 border-b border-green-100 flex justify-between items-center">
              <h2 className="font-extrabold text-green-900 flex items-center gap-2">
                <CheckCircle size={18} className="text-green-600" /> Active Roster
              </h2>
            </div>
            <div className="p-4 flex-1 bg-slate-50/50">
              <ul className="space-y-3">
                {activeUsers.map((user, i) => (
                  <li key={i} className="p-4 bg-white border border-slate-200 rounded-xl shadow-sm relative">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-mono text-sm font-bold text-slate-700">{user.id}</span>
                      <span className="text-xs font-black bg-green-100 text-green-800 px-2.5 py-1 rounded-md uppercase tracking-wide">
                        {user.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-medium">{user.appliedAt}</div>
                    {user.note && (
                      <div className="mt-3 text-xs bg-orange-50 text-orange-700 p-2 rounded border border-orange-100 font-medium">
                        {user.note}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </Card>

          {/* Column 2: Waitlist Queue */}
          <Card className="flex flex-col h-full">
            <div className="bg-orange-50 px-5 py-4 border-b border-orange-100 flex justify-between items-center">
              <h2 className="font-extrabold text-orange-900 flex items-center gap-2">
                <Clock size={18} className="text-orange-500" /> Waitlist Queue
              </h2>
            </div>
            <div className="p-4 flex-1 bg-slate-50/50">
              <ul className="space-y-3">
                {waitlist.map((candidate, i) => (
                  <li 
                    key={i} 
                    className={`p-4 border rounded-xl flex items-center justify-between ${
                      candidate.isNext ? 'bg-orange-50 border-orange-200 shadow-sm ring-1 ring-orange-200' : 'bg-white border-slate-200 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-sm ${
                        candidate.isNext ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-500'
                      }`}>
                        {candidate.rank}
                      </div>
                      <div>
                        <span className="font-mono text-sm font-bold text-slate-700 block">{candidate.id}</span>
                        {candidate.isNext ? (
                          <span className="text-xs font-black text-orange-600 uppercase tracking-widest mt-0.5 block">
                            {candidate.status}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 font-medium uppercase mt-0.5 block">
                            {candidate.status}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
                <li className="p-4 bg-slate-100/50 border border-slate-200 border-dashed rounded-xl flex items-center justify-center text-slate-400 text-sm font-bold">
                  +94 more candidates
                </li>
              </ul>
            </div>
          </Card>

          {/* Column 3: Automation Timeline */}
          <Card className="flex flex-col h-full">
            <div className="bg-slate-50 px-5 py-4 border-b border-slate-200 flex justify-between items-center">
              <h2 className="font-extrabold text-slate-800 flex items-center gap-2">
                <Activity size={18} className="text-blue-500" /> Automation Event Log
              </h2>
            </div>
            <div className="p-5 flex-1 relative bg-white">
              <div className="absolute left-8 top-5 bottom-5 w-0.5 bg-slate-100"></div>
              <ul className="relative space-y-6">
                 {timeline.map((item, i) => {
                   const isPenalty = item.event.includes('penalty');
                   const isPromoted = item.event.includes('promoted');
                   
                   let dotColor = 'bg-slate-300 border-white';
                   if (isPenalty) dotColor = 'bg-red-500 border-red-100';
                   else if (isPromoted) dotColor = 'bg-blue-500 border-blue-100';
                   
                   return (
                     <li key={i} className="flex relative pl-12">
                       <span className={`absolute left-0 top-1 w-6 h-6 rounded-full border-4 z-10 ${dotColor}`}></span>
                       <div>
                         <div className="flex items-center gap-2 mb-1">
                           <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                             {item.time}
                           </span>
                           <span className={`text-sm font-bold ${isPenalty ? 'text-red-700' : 'text-slate-800'}`}>
                             {item.event}
                           </span>
                         </div>
                         <p className="text-xs text-slate-500 font-medium">{item.desc}</p>
                       </div>
                     </li>
                   )
                 })}
              </ul>
            </div>
          </Card>
          
        </div>

        {/* 5. Bottom Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          {features.map((feat, i) => (
            <Card key={i} className="p-4 bg-white hover:bg-slate-50 transition-colors">
              <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center mb-3">
                <feat.icon size={20} className="text-blue-600" />
              </div>
              <h3 className="font-bold text-slate-800 mb-1">{feat.title}</h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">{feat.desc}</p>
            </Card>
          ))}
        </div>

      </div>
    </div>
  );
}
