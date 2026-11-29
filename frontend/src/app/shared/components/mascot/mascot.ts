import { Component, input } from '@angular/core';

@Component({
  selector: 'app-mascot',
  templateUrl: './mascot.html',
})
export class Mascot {
  size = input(120);
}