import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ApplicationAPI } from '../services/api';
import { RefreshCw, CheckCircle, Clock, Activity, ArrowRight, XCircle, AlertCircle } from 'lucide-react';

export default function ApplicationView() {
  const { applicationId } = useParams();
  
  const [data, setData] = useState({ statusInfo: null, history: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, historyRes] = await Promise.all([
        ApplicationAPI.getStatus(applicationId),
        ApplicationAPI.getHistory(applicationId)
      ]);
      
      if (statusRes.success && historyRes.success) {
        setData({
          statusInfo: statusRes.data,
          history: historyRes.data
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to recover applicant metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [applicationId]);

  if (loading && !data.statusInfo) return <div className="p-8 text-center">Loading applicant data...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Error: {error}</div>;
  if (!data.statusInfo) return null;

  const { statusInfo, history } = data;

  // Derive contextual color and icon maps for clean visual tracking
  const stateConfig = {
    'ACTIVE': { color: 'text-green-600', bg: 'bg-green-100', icon: <CheckCircle /> },
    'WAITLISTED': { color: 'text-amber-600', bg: 'bg-amber-100', icon: <Clock /> },
    'APPLIED': { color: 'text-blue-600', bg: 'bg-blue-100', icon: <Activity /> },
    'DECAYED': { color: 'text-purple-600', bg: 'bg-purple-100', icon: <AlertCircle /> },
    'REJECTED': { color: 'text-red-600', bg: 'bg-red-100', icon: <XCircle /> },
    'HIRED': { color: 'text-emerald-700', bg: 'bg-emerald-100', icon: <CheckCircle /> },
    'WITHDRAWN': { color: 'text-gray-600', bg: 'bg-gray-100', icon: <XCircle /> },
    'SYSTEM_QUARANTINED': { color: 'text-red-800', bg: 'bg-red-200', icon: <AlertCircle /> }
  };

  const currConfig = stateConfig[statusInfo.status] || stateConfig['APPLIED'];

  return (
    <div className="max-w-4xl mx-auto p-6 font-sans text-gray-800">
      
      {/* STATUS HEADER BLOCK */}
      <div className={`rounded-lg p-8 mb-8 border flex justify-between items-center ${currConfig.bg}`}>
        <div className="flex items-center gap-4">
           <div className={`p-3 rounded-full bg-white ${currConfig.color} shadow-sm`}>
             {currConfig.icon}
           </div>
           <div>
             <h1 className={`text-4xl font-extrabold tracking-tight ${currConfig.color}`}>
                {statusInfo.status}
             </h1>
             <p className="text-sm opacity-80 mt-1 font-mono text-gray-700">App ID: {applicationId}</p>
           </div>
        </div>

        <button 
            onClick={fetchData}
            className="flex items-center justify-center p-3 bg-white hover:bg-gray-50 text-gray-700 rounded-full shadow transition"
            title="Refresh Timeline"
            disabled={loading}
          >
            <RefreshCw className={loading ? "animate-spin" : ""} size={20} />
        </button>
      </div>

      {/* QUEUE RANKING MESSAGE BLOCK */}
      {statusInfo.status === 'WAITLISTED' && (
        <div className="bg-amber-50 border-l-4 border-amber-500 p-6 mb-8 shadow-sm">
          <h3 className="text-xl font-bold text-amber-900 flex items-center gap-2">
            You are #{statusInfo.queuePosition} in the queue!
          </h3>
          <p className="text-amber-700 mt-2">
            Once an active slot is released or decayed by current handlers, the Automated Promotion pipeline will formally advance your position natively.
          </p>
        </div>
      )}

      {/* EVENT SOURCING TIMELINE VISUALIZATION */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
        <h2 className="text-2xl font-bold mb-6 flex items-center gap-2 border-b pb-4">
          <Activity size={24} className="text-blue-500" /> State Machine Timeline
        </h2>
        
        {history.length === 0 ? (
          <p className="text-gray-500">No events logged yet.</p>
        ) : (
          <div className="relative border-l-2 border-gray-100 ml-3 space-y-8 pb-4">
            {history.map((event, i) => {
              const isLatest = i === history.length - 1;
              return (
                <div key={i} className="relative pl-8">
                  {/* Timeline Dot */}
                  <div className={`absolute -left-2.5 top-1.5 w-5 h-5 rounded-full border-4 border-white ${isLatest ? 'bg-blue-500 shadow-md' : 'bg-gray-300'}`}></div>
                  
                  {/* Event Text block */}
                  <div className={`bg-gray-50 rounded border ${isLatest ? 'border-blue-200 shadow-sm' : 'border-gray-100'} p-4`}>
                     <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-mono text-gray-500">
                          {new Date(event.timestamp).toLocaleString()}
                        </span>
                        <span className="text-xs font-bold px-2 py-1 bg-gray-200 text-gray-700 rounded uppercase tracking-wider">
                           {event.reason}
                        </span>
                     </div>
                     
                     <div className="flex items-center gap-3 text-lg font-bold">
                        {event.fromState ? (
                          <span className="text-gray-500">{event.fromState}</span>
                        ) : (
                          <span className="text-gray-400 italic">Created</span>
                        )}
                        <ArrowRight size={18} className="text-gray-400" />
                        <span className={stateConfig[event.toState]?.color || 'text-gray-800'}>
                          {event.toState}
                        </span>
                     </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

    </div>
  );
}
