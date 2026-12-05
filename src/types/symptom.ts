// Shared record shape. Agreed with placid-canna: only change through a Murmur message.

export type SymptomSource = 'chat' | 'voice' | 'watch';

export type CommunityReport = {
  source: string;
  url: string;
  excerpt: string;
  sentiment?: 'helped' | 'worse' | 'neutral';
};

export type SymptomEntry = {
  id: string;
  text: string;
  source: SymptomSource;
  createdAt: string; // ISO
  summary?: string;
  reports?: CommunityReport[];
};
