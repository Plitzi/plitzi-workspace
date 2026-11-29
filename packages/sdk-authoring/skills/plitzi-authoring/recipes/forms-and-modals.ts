/**
 * Do something on a click or a submit: a flow is `[trigger, steps…]`. A form manages its own submit and hands its
 * values to the flow; a modal starts hidden and a step opens it.
 */
import {
  button,
  closeModal,
  container,
  form,
  formControl,
  modalContainer,
  named,
  onClick,
  onSubmit,
  openModal,
  setState,
  text,
  toggleState
} from '@plitzi/sdk-authoring';

import type { SpaceSpec } from '@plitzi/sdk-authoring';

export const recipe: SpaceSpec = {
  name: 'Flows',
  permanentUrl: 'flows',
  settings: { siteName: 'Flows', language: 'en', shareImage: '/og.png' },
  pages: [
    {
      id: 'home',
      name: 'Home',
      slug: '',
      body: [
        container({
          subType: 'main',
          children: [
            button({ content: 'Save', flows: [[onClick(), setState({ key: 'saved', type: 'boolean', value: true })]] }),
            // A switch is named for how it leaves its default: shown until somebody hides it.
            button({ content: 'Hide details', flows: [[onClick(), toggleState({ key: 'detailsHidden' })]] }),
            form({
              id: 'signup',
              managedByInteractions: true,
              flows: [
                [named('sent', onSubmit()), setState({ key: 'email', type: 'text', value: '{{ sent.values.email }}' })]
              ],
              children: [
                // Optional unless it says so, as an HTML field is: a sign-up without an address is no sign-up.
                formControl({ name: 'email', label: 'Email', subType: 'email', required: true }),
                button({ content: 'Sign up', subType: 'submit' })
              ]
            }),
            modalContainer({
              id: 'details',
              visible: false,
              title: 'Details',
              children: [
                text('What the modal says.'),
                button({
                  content: '',
                  label: 'Close',
                  icon: 'fa-solid fa-xmark',
                  flows: [[onClick(), closeModal('details')]]
                })
              ]
            }),
            button({ content: 'Open', flows: [[onClick(), openModal('details')]] })
          ]
        })
      ]
    }
  ]
};
