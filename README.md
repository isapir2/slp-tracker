# SLP Tracker

A comprehensive tool designed for Speech-Language Pathologists (SLPs) to manage their caseload, track student progress on specific goals, and log session data with automated mastery detection.

## Features

- **Clinician Authentication**: Secure registration and login for SLPs.
- **Caseload Management**: Easily add and manage a list of students.
- **Goal Tracking**: Create specific, measurable goals for each student, including target accuracy and required consecutive sessions for mastery.
- **Session Logging**: Record successful and total trials for each session, along with clinical notes.
- **Mastery Detection**: Automatically locks goals once the student has met the target accuracy for the required number of consecutive sessions.
- **Data Security**: Secure data handling with JWT-based authentication and hashed passwords.

## Tech Stack

### Frontend
- **React**: Modern UI library for a responsive experience.
- **Axios**: For seamless API communication.
- **CSS**: Custom styling for a clean, professional interface.

### Backend
- **Node.js & Express**: Robust and scalable server-side environment.
- **PostgreSQL**: Relational database for structured data management.
- **JWT (JSON Web Tokens)**: Secure, stateless authentication.
- **Bcrypt.js**: Industry-standard password hashing.

## Getting Started

### Prerequisites
- Node.js (v14 or higher)
- PostgreSQL database
- npm or yarn

### Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd slp-tracker
   ```

2. **Backend Setup**:
   ```bash
   cd backend
   npm install
   ```
   - Create a `.env` file in the `backend` directory and add the following variables:
     ```env
     DATABASE_URL=your_postgresql_connection_string
     JWT_SECRET=your_secure_random_secret
     ```
   - (Optional) Run `node check_db.js` to verify your database connection.

3. **Frontend Setup**:
   ```bash
   cd ../frontend
   npm install
   ```

### Running the Application

1. **Start the Backend**:
   ```bash
   cd backend
   node index.js
   ```
   The server will start on [http://localhost:5001](http://localhost:5001).

2. **Start the Frontend**:
   ```bash
   cd ../frontend
   npm start
   ```
   The application will open in your browser at [http://localhost:3000](http://localhost:3000).

## Database Schema

The application uses the following primary tables:
- **Clinician**: Stores SLP account information.
- **Student**: Manages student profiles linked to a clinician.
- **Goal**: Defines specific targets for students.
- **Session_Log**: Records trial data and notes for each session.

## License

This project is licensed under the ISC License.
