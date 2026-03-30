"use client";
import React from 'react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  LineController,
  BarController,
  DoughnutController,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  LineController,
  BarController,
  DoughnutController,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

/** Vivid, high-contrast palette for clearer series separation */
export const palette = [
  '#2563eb', // blue
  '#7c3aed', // violet
  '#f97316', // orange
  '#06b6d4', // cyan
  '#22c55e', // green
  '#ef4444', // red
  '#eab308', // yellow
  '#ec4899', // pink
  '#14b8a6', // teal
  '#8b5cf6', // purple
  '#3b82f6', // sky blue
  '#84cc16', // lime
  '#f43f5e', // rose
  '#0ea5e9', // light blue
  '#f59e0b', // amber
];

/** Primary accents mapped by metric for consistent distinctness */
export const chartTheme = {
  barPrimary: 'rgba(37, 99, 235, 0.62)',      // revenue
  barPrimaryMuted: 'rgba(59, 130, 246, 0.36)', // secondary revenue
  barAccent: 'rgba(34, 197, 94, 0.58)',        // highlight bars
  lineStroke: '#f97316',                       // line = orange
  lineFillTop: 'rgba(249, 115, 22, 0.24)',
  lineFillBottom: 'rgba(249, 115, 22, 0.03)',
  barCustomers: 'rgba(6, 182, 212, 0.62)',     // cyan
  barOrders: 'rgba(124, 58, 237, 0.60)',       // violet
  barSkus: 'rgba(34, 197, 94, 0.58)',          // green
};

export const commonOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 480 },
  interaction: { intersect: false, mode: 'index' as const },
  plugins: {
    legend: {
      display: false,
    },
    tooltip: {
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      titleColor: '#f1f5f9',
      bodyColor: '#cbd5e1',
      borderColor: 'rgba(255, 255, 255, 0.06)',
      borderWidth: 1,
      padding: 12,
      cornerRadius: 10,
      displayColors: true,
      boxWidth: 8,
      boxHeight: 8,
      titleFont: { size: 12, weight: 600 },
      bodyFont: { size: 12, weight: 400 },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      border: { display: false },
      ticks: { color: '#94a3b8', font: { size: 11, weight: 500 }, maxRotation: 0 },
    },
    y: {
      grid: {
        color: '#f1f5f9',
        lineWidth: 1,
      },
      border: { display: false },
      ticks: { color: '#94a3b8', font: { size: 11, weight: 500 }, maxTicksLimit: 6 },
    },
  },
};
