export type TrainerDepartment = 
  | 'ICT'
  | 'Business'
  | 'Automotive'
  | 'Hospitality'
  | 'Construction'
  | 'Tourism'
  | 'Health'
  | 'Agriculture'
  | 'Other';

export type ResourceType = 
  | 'lesson_plan'
  | 'notes'
  | 'scheme_of_work'
  | 'assessment'
  | 'other';

export type ResourceStatus = 
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected';

export type MaterialPurchaseStatus = 'pending' | 'completed' | 'failed';

export interface TrainerSignupRequest {
  email: string;
  password: string;
  fullName: string;
  department: TrainerDepartment;
}

export interface TrainerResponse {
  id: string;
  email: string;
  fullName: string;
  department: TrainerDepartment;
  createdAt: string;
  isVerified: boolean;
  bio?: string;
  institution?: string;
  contactEmail?: string;
  verificationStatus?: string;
  isAdmin?: boolean;
  totalUploads?: number;
  totalDownloads?: number;
  updatedAt?: string;
}

export interface TrainerProfileUpdate {
  fullName?: string;
  bio?: string;
  institution?: string;
  contactEmail?: string;
  department?: TrainerDepartment;
}

export interface Resource {
  id: string;
  trainerId: string;
  title: string;
  department: TrainerDepartment;
  resourceType: ResourceType;
  description?: string;
  cbetUnits?: string;
  fileUrl: string;
  status: ResourceStatus;
  uploadedAt: string;
  approvalDate?: string;
  approvedBy?: string;
  rejectionReason?: string;
  downloadCount: number;
  rating: number;
  priceKes: number;
  pricingUpdatedAt?: string;
  lastDownloaded?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceUploadRequest {
  title: string;
  department: TrainerDepartment;
  resourceType: ResourceType;
  description?: string;
  cbetUnits?: string;
  trainerId?: string;
  file?: unknown; // File handling deferred to Phase 2 with multer setup
}

export interface Review {
  id: string;
  resourceId: string;
  trainerId: string;
  rating: number;
  comment?: string;
  createdAt: string;
  updatedAt: string;
  trainerName?: string;
  trainerDepartment?: string;
}

export interface ReviewRequest {
  rating: number;
  comment?: string;
}

export interface RatingAggregate {
  average: number;
  count: number;
  distribution: Record<number, number>;
}

export interface ApiError {
  error: string;
  details?: string;
}

export interface ApiSuccess<T> {
  success: boolean;
  data: T;
}
