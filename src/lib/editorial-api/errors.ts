/**
 * Nashr API’si xatolari: `{ error: { code, message, request_id, errors?: [{ field, locale?, code, message }] } }`.
 * Xabarlar inglizcha (agent uchun barqaror), ichki tafsilot (stack, SQL, kalit) hech qachon chiqmaydi.
 */
export type FieldError = { field: string; locale?: 'uz' | 'ru' | 'en'; code: string; message: string }

export type EditorialErrorCode =
  | 'unauthorized'
  | 'invalid_api_key'
  | 'api_key_revoked'
  | 'api_key_expired'
  | 'insufficient_scope'
  | 'https_required'
  | 'forbidden'
  | 'not_found'
  | 'method_not_allowed'
  | 'idempotency_key_required'
  | 'idempotency_key_reused'
  | 'idempotency_in_progress'
  | 'slug_conflict'
  | 'already_published'
  | 'article_not_editable'
  | 'payload_too_large'
  | 'unsupported_media_type'
  | 'invalid_json'
  | 'validation_failed'
  | 'publish_requirements_not_met'
  | 'publish_gate_failed'
  | 'rate_limited'
  | 'internal'

export class EditorialError extends Error {
  constructor(
    readonly status: number,
    readonly code: EditorialErrorCode,
    message: string,
    readonly errors?: FieldError[],
    readonly details?: Record<string, unknown>,
  ) {
    super(message)
  }
}

export const validationError = (errors: FieldError[], message = 'Request validation failed.') => new EditorialError(422, 'validation_failed', message, errors)

export function errorBody(e: EditorialError, requestId: string) {
  return {
    error: {
      code: e.code,
      message: e.message,
      request_id: requestId,
      ...(e.errors?.length ? { errors: e.errors } : {}),
      ...(e.details ? { details: e.details } : {}),
    },
  }
}
