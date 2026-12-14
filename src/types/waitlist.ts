export interface SocialLinks {
  x: string;
  discord: string;
  instagram: string;
  telegram: string;
}

export interface PublicSettings {
  websiteTitle: string;
  announcementText: string;
  tickerText: string;
  launchDate: string | null;
  launchStatus: string;
  isLaunched: boolean;
  earlyAccessCode: string;
  downloadUrl: string;
  waitlistEnabled: boolean;
  socialLinks: SocialLinks;
  contactEmail: string;
  verifiedCount: number;
}

export interface VipMemberData {
  email: string;
  queueNumber: number;
  formattedQueueNumber: string;
  verificationStatus: 'verified';
  status: string;
  createdAt: string;
  verifiedAt: string;
}

export interface AdminMetrics {
  totalRegisteredUsers: number;
  latestQueueNumber: number;
}

export interface AdminSettings {
  launchDate: string | null;
  launchStatus: string;
  websiteTitle: string;
  announcementText: string;
  tickerText: string;
  earlyAccessCode: string;
  downloadUrl: string;
  earlyAccessEnabled: boolean;
  isLaunched: boolean;
  waitlistEnabled: boolean;
  socialLinks: SocialLinks;
  contactEmail: string;
  updatedAt: string;
}

export interface AdminRegistrationRow {
  email: string;
  queue_number: number;
  formatted_queue_number: string;
  status: string;
  created_at: string;
}
