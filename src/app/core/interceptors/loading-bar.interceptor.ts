import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { LoadingBarService } from '../services/loading-bar.service';

export const loadingBarInterceptor: HttpInterceptorFn = (req, next) => {
  const loadingBar = inject(LoadingBarService);
  loadingBar.startRequest();

  return next(req).pipe(finalize(() => loadingBar.endRequest()));
};
