export interface LeadMetrics {
  total: number;
  today: number;
  thisWeek: number;
  thisMonth: number;

  byStatus: {
    new: number;
    contacted: number;
    qualified: number;
    won: number;
    lost: number;
  };
}
