/**
 * Shared Types for Frontend and Backend
 * This file contains all TypeScript interfaces and types used across the API boundary
 */

// ============================================================================
// Trainer Types
// ============================================================================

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

export interface TrainerSignupRequest {
  email: string;
  password: string;
  fullName: string;
  department: TrainerDepartment;
}

export interface TrainerSigninRequest {
  email: string;
  password: string;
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

export interface AuthResponse extends TrainerResponse {
  token: string;
}

export interface GoogleAuthRequest {
  credential: string;
}

export interface GoogleAuthProfileRequiredResponse {
  requiresProfile: true;
  email: string;
  fullName: string;
  googleSignupToken: string;
}

export type GoogleAuthResponse = AuthResponse | GoogleAuthProfileRequiredResponse;

export interface GoogleAuthCompleteRequest {
  googleSignupToken: string;
  department: TrainerDepartment;
  fullName?: string;
}

export interface TrainerProfileUpdate {
  fullName?: string;
  bio?: string;
  institution?: string;
  contactEmail?: string;
  department?: TrainerDepartment;
}

// ============================================================================
// Resource Types
// ============================================================================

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
}

// ============================================================================
// Material Payment Types
// ============================================================================

export type MaterialPurchaseStatus = 'pending' | 'completed' | 'failed';

export interface MpesaStkResponse {
  purchaseId: string;
  checkoutRequestId: string;
  message: string;
}

export interface MaterialAccessResponse {
  purchased: boolean;
  resourceId: string;
  purchaseId?: string;
  amountKes?: number;
  paidAt?: string;
}

// ============================================================================
// Review Types
// ============================================================================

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

// ============================================================================
// API Response Wrappers
// ============================================================================

export interface ApiError {
  error: string;
  details?: string;
}

export interface ApiSuccess<T> {
  success: boolean;
  data: T;
}

// ============================================================================
// HTTP Request/Response Types
// ============================================================================

export interface HttpResponse<T = unknown> {
  status: number;
  data?: T;
  error?: string;
}
