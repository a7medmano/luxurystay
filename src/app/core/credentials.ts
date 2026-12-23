import { HttpInterceptorFn } from '@angular/common/http';

/**
 * The API issues the visitor identity as a cookie and every booking cap keys on it, so each
 * request has to carry it. An interceptor rather than a client feature: it works on this
 * Angular version, where `withCredentials()` is not exported.
 */
export const credentialsInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ withCredentials: true }));
