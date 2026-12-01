export type TopupStatusProps = {
  [key: string]: string;
};

export const TOPUP_STATUS: TopupStatusProps[] = [
  { color: 'orange', label: 'Pending' },
  { color: 'red', label: 'Rejected' },
  { color: 'green', label: 'Completed' },
];
