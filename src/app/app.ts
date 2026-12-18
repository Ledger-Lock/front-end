import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastContainerComponent } from './shared/components/toast-container/toast-container.component';
import { TopLoadingBarComponent } from './shared/components/top-loading-bar/top-loading-bar.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastContainerComponent, TopLoadingBarComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
