import type { Metadata } from "next";
import { ApplicationAnalyticsView } from "@/components/features/application-analytics";

export const metadata: Metadata = {
  title: "Progress Analytics",
  description:
    "Application analytics: conversion funnel with stage-to-stage ratios, drop-off insights with honest caveats, application timelines, timing averages and an outcome journal — computed from your real tracker records.",
};

export default function ProgressAnalyticsPage() {
  return <ApplicationAnalyticsView />;
}
