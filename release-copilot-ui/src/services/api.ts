import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:5000/api", // your backend
});

export const fetchDashboard = (team) => API.get(`/dashboard?team=${team}`);