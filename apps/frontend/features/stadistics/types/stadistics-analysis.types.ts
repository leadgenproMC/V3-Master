export interface StadisticsFinding {
  id: string;
  statement: string;
  evidence_keys: string[];
}

export interface StadisticsSignal {
  id: string;
  statement: string;
  evidence_keys: string[];
}

export interface StadisticsAnalysisResult {
  summary: string;
  findings: StadisticsFinding[];
  signals: StadisticsSignal[];
}
