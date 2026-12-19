import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { BottomNav } from '@shared/components/bottom-nav/bottom-nav';
import { Navbar } from '@shared/components/navbar/navbar';

/**
 * Shell of the signed-in app: navbar on top, routed page in between, tab bar
 * at the bottom. Mounted as the parent route of every protected page, so the
 * guard runs once and `/login` renders bare from outside it.
 */
@Component({
  selector: 'app-shell',
  imports: [BottomNav, Navbar, RouterOutlet],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {}
