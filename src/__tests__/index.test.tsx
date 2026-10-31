import '@testing-library/jest-dom';
import { render } from '@lynx-js/react/testing-library';
import { expect, test } from '@rstest/core';

import { App } from '../App';

test('App boots into the home screen with the mock library', async () => {
  const { findByText } = render(<App />);
  expect(await findByText('chip')).toBeInTheDocument();
  expect(await findByText('Today')).toBeInTheDocument();
  expect(await findByText('By month')).toBeInTheDocument();
});
