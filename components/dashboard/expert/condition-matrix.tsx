"use client";

import React, { memo } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConditionState, Season, Region, TimeOfDay } from "./mock-data";

interface ConditionMatrixProps {
  conditions: ConditionState;
  onConditionChange: <K extends keyof ConditionState>(
    key: K,
    value: ConditionState[K]
  ) => void;
}

export const ConditionMatrix = memo(
  ({ conditions, onConditionChange }: ConditionMatrixProps) => {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-ink/4 bg-paper/50 backdrop-blur-md mb-6 shadow-sm">
        {/* Season Tabs */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-ink-light uppercase tracking-wider">
            Season
          </span>
          <Tabs
            value={conditions.season}
            onValueChange={(val) => onConditionChange("season", val as Season)}
          >
            <TabsList variant="default" className="bg-ink/4">
              <TabsTrigger value="spring">Spring</TabsTrigger>
              <TabsTrigger value="summer">Summer</TabsTrigger>
              <TabsTrigger value="autumn">Autumn</TabsTrigger>
              <TabsTrigger value="winter">Winter</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-ink-light uppercase tracking-wider">
              Region
            </span>
            <Select
              value={conditions.region}
              onValueChange={(val) => onConditionChange("region", val as Region)}
            >
              <SelectTrigger className="w-35 bg-white">
                <SelectValue placeholder="Select region" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="north-vietnam">Northern Vietnam</SelectItem>
                <SelectItem value="central-vietnam">Central Vietnam</SelectItem>
                <SelectItem value="south-vietnam">Southern Vietnam</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-ink-light uppercase tracking-wider">
              Time Cycle
            </span>
            <Select
              value={conditions.timeOfDay}
              onValueChange={(val) =>
                onConditionChange("timeOfDay", val as TimeOfDay)
              }
            >
              <SelectTrigger className="w-35 bg-white">
                <SelectValue placeholder="Select time" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dawn">Dawn</SelectItem>
                <SelectItem value="peak-photosynthesis">Peak Photosynthesis</SelectItem>
                <SelectItem value="night-rest">Night Rest</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
    );
  }
);
ConditionMatrix.displayName = "ConditionMatrix";
