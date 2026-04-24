import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { JobAPI } from '../services/api';
import { RefreshCw, Users, Clock, Briefcase, Calendar, ChevronRight, Inbox } from 'lucide-react';

export default function Dashboard() {
  const { jobId } = useParams();
  const [pipeline, setPipeline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Focus on Manual Data Fetching strategy instead of heavy polling circuits to keep Node backend responsive
  const fetchPipeline = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await JobAPI.getPipeline(jobId);
      if (resp.success) {
        setPipeline(resp.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch pipeline data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Initial Hydration
    fetchPipeline();
  }, [jobId]);

  if (loading && !pipeline) return <div className="p-8 text-center">Loading Pipeline Data...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Error: {error}</div>;
  if (!pipeline) return null;

  const { job, counts, active, waitlisted } = pipeline;
  const isFull = job.activeCount >= job.capacity;
  const capacityPercentage = Math.min((job.activeCount / job.capacity) * 100, 100).toFixed(0);

  const formatDate = (dateString) => {
    if (!dateString) return 'Unknown Date';
    return new Date(dateString).toLocaleDateString(undefined, {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  return (
    <div className="max-w-6xl mx-auto p-6 font-sans text-gray-800">
      
      {/* HEADER SECTION & CAPACITY METER */}
      <div className="bg-white shadow-sm rounded-xl p-8 mb-8 border border-gray-200">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <h1 className="text-3xl font-extrabold flex items-center gap-3 mb-2 text-gray-900">
              <Briefcase className="text-blue-600" size={32} /> {job.title}
            </h1>
            <p className="text-gray-500 font-mono text-sm tracking-wide bg-gray-100 px-3 py-1 rounded-md inline-block">Job ID: {job.id}</p>
          </div>
          
          <button 
            onClick={fetchPipeline}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow-sm transition-colors active:scale-95"
            disabled={loading}
          >
            <RefreshCw className={loading ? "animate-spin" : ""} size={18} />
            {loading ? 'Syncing...' : 'Sync Pipeline'}
          </button>
        </div>

        {/* Visual Capacity Bar */}
        <div className="mt-8 bg-gray-50 rounded-lg p-5 border border-gray-100">
          <div className="flex justify-between items-end mb-2">
            <span className="text-sm font-bold text-gray-600 uppercase tracking-wider">Pipeline Capacity</span>
            <span className={`text-lg font-black ${isFull ? 'text-red-600' : 'text-green-600'}`}>
              {job.activeCount} / {job.capacity} Slots Filled
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
            <div 
              className={`h-3 rounded-full transition-all duration-1000 ${isFull ? 'bg-red-500' : 'bg-green-500'}`} 
              style={{ width: `${capacityPercentage}%` }}
            ></div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* ACTIVE APPLICANTS */}
        <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
          <div className="bg-green-50/50 px-6 py-5 border-b border-gray-100 flex justify-between items-center flex-shrink-0">
            <h2 className="text-xl font-extrabold text-gray-800 flex items-center gap-2">
              <Users size={22} className="text-green-600" /> Active Roster
            </h2>
            <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-bold shadow-sm">
              {counts.activeCount}
            </span>
          </div>
          
          <div className="p-4 flex-grow bg-gray-50/30">
            {active.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 py-12">
                <Inbox size={48} className="mb-4 opacity-50" />
                <p className="font-medium">No active personnel assigned.</p>
                <p className="text-sm mt-1">Waitlist automatic promotion is likely idle.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {active.map(app => (
                  <li key={app._id} className="p-4 bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow group">
                    <div className="flex justify-between items-start mb-2">
                      <Link to={`/application/${app._id}`} className="font-mono text-sm text-blue-600 font-bold group-hover:text-blue-700 flex items-center gap-1 transition-colors">
                        {app._id.slice(-8)} <ChevronRight size={14} />
                      </Link>
                      <span className="h-6 px-3 flex items-center text-xs font-bold bg-green-100 text-green-800 rounded-full">ACTIVE</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                      <Calendar size={14} />
                      <span>{formatDate(app.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>


        {/* WAITLISTED APPLICANTS */}
        <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
          <div className="bg-amber-50/50 px-6 py-5 border-b border-gray-100 flex justify-between items-center flex-shrink-0">
            <h2 className="text-xl font-extrabold text-gray-800 flex items-center gap-2">
              <Clock size={22} className="text-amber-600" /> Waitlist Queue
            </h2>
            <span className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-sm font-bold shadow-sm">
              {counts.waitlistCount} In Line
            </span>
          </div>
          
          <div className="p-4 flex-grow bg-gray-50/30">
            {waitlisted.length === 0 ? (
               <div className="h-full flex flex-col items-center justify-center text-gray-400 py-12">
                 <Clock size={48} className="mb-4 opacity-50" />
                 <p className="font-medium">No candidates in holding.</p>
                 <p className="text-sm mt-1">Capacity gaps will remain unfilled.</p>
               </div>
            ) : (
              <ul className="space-y-3">
                {waitlisted.map((app, index) => {
                  const isNext = index === 0;
                  return (
                    <li key={app._id} className={`p-4 border rounded-lg flex items-center justify-between transition-all group hover:shadow-md ${isNext ? 'bg-amber-50/50 border-amber-300 shadow-sm ring-1 ring-amber-100' : 'bg-white border-gray-200 hover:border-blue-300'}`}>
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-lg ${isNext ? 'bg-amber-500 text-white shadow-inner' : 'bg-gray-100 text-gray-400 border border-gray-200'}`}>
                          {index + 1}
                        </div>
                        <div>
                          <Link to={`/application/${app._id}`} className={`font-mono text-sm font-bold flex items-center gap-1 transition-colors ${isNext ? 'text-amber-800 hover:text-amber-900' : 'text-blue-600 hover:text-blue-700'}`}>
                            {app._id.slice(-8)} <ChevronRight size={14} />
                          </Link>
                          {isNext ? (
                            <p className="text-xs font-black text-amber-600 uppercase tracking-wide mt-1">Next To Promote</p>
                          ): (
                            <div className="flex items-center gap-1 text-xs text-gray-400 font-medium mt-1">
                               <Calendar size={12} /> {formatDate(app.createdAt)}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                         <span className={`text-xs font-mono px-3 py-1.5 rounded-md border font-bold ${isNext ? 'bg-white text-amber-700 border-amber-200' : 'bg-gray-50 text-gray-400 border-gray-200'}`}>
                           Rank: {app.queuePosition.toString().slice(-6)}
                         </span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>

      </div>
    </div>
  );
}
