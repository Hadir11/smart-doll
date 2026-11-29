import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Mascot } from '../../shared/components/mascot/mascot';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, Mascot],
  templateUrl: './landing.html',
})
export class Landing {
  perks = ['Apprentissage personnalisé', 'Suivi des progrès en direct', 'Un compagnon éducatif'];
}