# Scalable Job Application Pipeline

An enterprise-grade, concurrency-safe application pipeline engineered to handle massive applicant throughput without race conditions, bottlenecking, or database contention. The platform manages strict active reviewer limits, infinite waitlist staging, and automated promotion logic perfectly mapped to a responsive React Dashboard.

**📺 Project Demo Video:** [Watch the Full Pipeline Showcase on YouTube](https://youtu.be/F93VN6J3uaY)

## Core Architectural Features
- **Deterministic Waitlisting:** Waitlist slots are calculated using high-resolution timestamps, completely eradicating `$inc` incrementer bottlenecks.
- **Optimistic Concurrency Control (OCC):** The backend relies entirely on multi-condition `$set` locks (`findOneAndUpdate`) within boundary queries to completely prevent race conditions, particularly "Buzzer Beater" scenarios where a candidate acknowledges their slot milliseconds before the decay engine kicks in.
- **Automated Cascade Promotion:** When an Active slot is cleared (via Hired, Rejected, or Decayed), the Promotion Engine cascades natively without relying on manual triggers, bringing up the exact `Rank #1` candidate from the waitlist immediately.
- **Event Sourced Timelines:** Every transition (`APPLIED -> WAITLISTED -> ACTIVE -> DECAYED`) is historically logged in an immutable `StateTransitions` collection providing full systemic auditability.
- **No-ACK Penalty Decay:** An automated Worker constantly checks `ACTIVE` profiles for expired acknowledgement windows. If missed, the user is safely dropped down to the Waitlist (+5 Penalty Rank) and the next user in line replaces them.

---

## Tech Stack
**Backend:** Node.js, Express.js, MongoDB (Mongoose)
**Frontend:** React 18, Vite, Tailwind CSS, Lucide Icons

---

## Installation & Setup

You will need two terminal windows to run both the API and the UI components simultaneously.

### 1. Backend Dependencies
In the root directory of the project, install the API modules:
```bash
npm install
```

### 2. Frontend Dependencies
Navigate into the `frontend` folder and install the UI node modules:
```bash
cd frontend
npm install
```

---

## Running the Project

### Database Seeding
To visualize the workflow immediately, you can populate the database with a simulated job block and active candidates:
*(Note: A local patch ensures this works perfectly on Standalone MongoDB instances on your laptop!)*
```bash
node seed.js
```

### Launching the Servers
**Terminal 1 (Backend API & Background Workers):**
```bash
node src/app.js
```
*The backend API mounts to `http://localhost:3000`*

**Terminal 2 (React Dashboard):**
```bash
cd frontend
npm run dev
```
*The frontend mounts to `http://localhost:5173`*

---

## How the UI System Works

The React interface contains three completely distinct modes of visualization depending on your goal.

### 1. Interactive Simulation Demo (`/demo`)
**Best for: Presentations, Investor Pitches, Jury Walkthroughs.**
Navigating to `http://localhost:5173/demo` brings up a purely localized, mocked configuration interface. 
- **Setup Stage:** You can manually input a Job Title, Active Slot bounds, and Penalty limits right in front of the audience.
- **Live Simulator:** Upon launching, it transitions to a completely synchronized React-state board. Clicking `Add Applicant`, `Trigger Exit`, or `Simulate No-ACK` will visually bounce data between the Waitlist array, Active array, Timeline Log, and Database JSON view in real-time. *This requires no backend connection at all.*

### 2. Analytical Connected Dashboard (`/dashboard/:jobId`)
**Best for: Live Monitoring of the actual Backend Database.**
When you run `node seed.js`, the terminal will output a dynamic URL (e.g., `http://localhost:5173/dashboard/69e...`). Visiting this URL triggers the frontend to dynamically ping the Express.js Read API, aggregating the current accurate state of that specific Job directly from the MongoDB models.

### 3. Application Transition History (`/application/:applicationId`)
Clicking on any candidate's blue ID natively inside the Connected Dashboard will drill down into their specific timeline profile. This queries the `StateTransitions` collection and renders a beautiful linear timeline mapping exactly when they Applied, when they were Promoted, and exactly why they lost their slot.
