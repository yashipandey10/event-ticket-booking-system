import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { App } from '../../src/app';

test('the workspace renders the React shell with the DOM testing setup', () => {
  render(<App />);

  expect(screen.getByRole('main')).toBeInTheDocument();
});
