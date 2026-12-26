/**
 * Shared Constants for Frontend and Backend
 * This file contains API endpoints, validation rules, and other constants used across the application
 */

// ============================================================================
// API Endpoints
// ============================================================================

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const AUTH_TOKEN_STORAGE_KEY = 'cbet_auth_token';
export const TRAINER_DATA_STORAGE_KEY = 'trainerData';

export const API_ENDPOINTS = {
  // Health
  HEALTH: '/health',

  // Authentication
  SIGNUP: '/api/trainers/signup',
  SIGNIN: '/api/trainers/signin',
  VERIFY_EMAIL:'/api/trainers/verify-email',
  RESEND_VERIFICATION: '/api/trainers/resend-verification',

  // Trainer Profile
  TRAINER_PROFILE: (trainerId: string) => `/api/trainers/${trainerId}`,
  TRAINER_ME_PROFILE: '/api/trainers/me/profile',
  TRAINER_MY_RESOURCES: '/api/trainers/me/resources',
  TRAINER_UPDATE_PROFILE: (trainerId: string) => `/api/trainers/${trainerId}`,

  // Leaderboard
  TRAINER_LEADERBOARD: '/api/trainers/leaderboard',

  // Resources
  RESOURCES: '/api/resources',
  RESOURCE_UPLOAD: '/api/resources/upload',
  TRAINER_RESOURCES: (trainerId: string) => `/api/trainers/${trainerId}/resources`,
  APPROVED_RESOURCES: '/api/resources/approved',
  RESOURCE_BY_ID: (resourceId: string) => `/api/resources/${resourceId}`,

  // Reviews
  RESOURCE_REVIEWS: (resourceId: string) => `/api/resources/${resourceId}/reviews`,
  RESOURCE_REVIEW: (resourceId: string, reviewId: string) => `/api/resources/${resourceId}/reviews/${reviewId}`,
  RESOURCE_RATING: (resourceId: string) => `/api/resources/${resourceId}/rating`,

  // Admin
  ADMIN_PENDING_RESOURCES: '/api/admin/resources/pending',
  ADMIN_RESOURCES: '/api/admin/resources',
  ADMIN_APPROVE_RESOURCE: (resourceId: string) => `/api/admin/resources/${resourceId}/approve`,
  ADMIN_REJECT_RESOURCE: (resourceId: string) => `/api/admin/resources/${resourceId}/reject`,
  ADMIN_SET_RESOURCE_PRICING: (resourceId: string) => `/api/admin/resources/${resourceId}/pricing`,

  // Material payments
  MPESA_STK: '/api/payments/mpesa/stk',
  MATERIAL_ACCESS: (resourceId: string) => `/api/payments/materials/${resourceId}/access`,
  MATERIAL_DOWNLOAD: (resourceId: string) => `/api/materials/${resourceId}/download`,
} as const;

// ============================================================================
// Validation Rules
// ============================================================================

export const VALIDATION = {
  EMAIL: {
    PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    MIN_LENGTH: 5,
    MAX_LENGTH: 255,
    ERROR_MESSAGE: 'Please enter a valid email address',
  },
  PASSWORD: {
    MIN_LENGTH: 8,
    MAX_LENGTH: 255,
    REQUIRE_UPPERCASE: true,
    REQUIRE_LOWERCASE: true,
    REQUIRE_NUMBER: true,
    ERROR_MESSAGE: 'Password must be at least 8 characters with uppercase, lowercase, and a number',
  },
  FULL_NAME: {
    MIN_LENGTH: 2,
    MAX_LENGTH: 255,
    ERROR_MESSAGE: 'Full name must be between 2 and 255 characters',
  },
  BIO: {
    MAX_LENGTH: 1000,
    ERROR_MESSAGE: 'Bio must not exceed 1000 characters',
  },
  INSTITUTION: {
    MAX_LENGTH: 255,
    ERROR_MESSAGE: 'Institution name must not exceed 255 characters',
  },
  RESOURCE_TITLE: {
    MIN_LENGTH: 3,
    MAX_LENGTH: 120,
    ERROR_MESSAGE: 'Title must be between 3 and 120 characters',
  },
  RESOURCE_DESCRIPTION: {
    MAX_LENGTH: 5000,
    ERROR_MESSAGE: 'Description must not exceed 5000 characters',
  },
} as const;

// ============================================================================
// Department Options
// ============================================================================

export const DEPARTMENTS = [
  'ICT',
  'Business',
  'Automotive',
  'Hospitality',
  'Construction',
  'Tourism',
  'Health',
  'Agriculture',
  'Other',
] as const;

// ============================================================================
// Resource Type Options
// ============================================================================

export const RESOURCE_TYPES = [
  { value: 'lesson_plan', label: 'Lesson Plan' },
  { value: 'notes', label: 'Notes' },
  { value: 'scheme_of_work', label: 'Scheme of Work' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'other', label: 'Other' },
] as const;

// ============================================================================
// Resource Status
// ============================================================================

export const RESOURCE_STATUS = {
  DRAFT: 'draft',
  PENDING_REVIEW: 'pending_review',
  APPROVED: 'approved',
  REJECTED: 'rejected',
} as const;

export const RESOURCE_STATUS_LABELS = {
  draft: 'Draft',
  pending_review: 'Pending Review',
  approved: 'Approved',
  rejected: 'Rejected',
} as const;

// ============================================================================
// HTTP Headers
// ============================================================================

export const HTTP_HEADERS = {
  CONTENT_TYPE: 'Content-Type',
  CONTENT_TYPE_JSON: 'application/json',
  AUTHORIZATION_HEADER: 'Authorization',
} as const;

// ============================================================================
// Error Messages
// ============================================================================

export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Network error. Please check your connection and try again.',
  SERVER_ERROR: 'Server error. Please try again later.',
  UNAUTHORIZED: 'Unauthorized. Please log in.',
  FORBIDDEN: 'Forbidden. You do not have permission to access this resource.',
  NOT_FOUND: 'Resource not found.',
  INVALID_EMAIL: 'Email is already registered.',
  INVALID_PASSWORD: 'Email or password is incorrect.',
  VALIDATION_ERROR: 'Please check your input and try again.',
} as const;

// ============================================================================
// Success Messages
// ============================================================================

export const SUCCESS_MESSAGES = {
  SIGNUP_SUCCESS: 'Account created successfully!',
  SIGNIN_SUCCESS: 'Signed in successfully!',
  PROFILE_UPDATED: 'Profile updated successfully!',
  RESOURCE_UPLOADED: 'Resource uploaded successfully!',
  RESOURCE_DELETED: 'Resource deleted successfully!',
  VERIFICATION_EMAIL_SENT: 'Verification email sent. Please check your inbox.',
  EMAIL_VERIFIED: 'Email verified successfully!'
} as const;
