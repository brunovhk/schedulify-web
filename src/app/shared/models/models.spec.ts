import { HttpErrorResponse } from '@angular/common/http';
import { convertToParamMap } from '@angular/router';
import { readErrorMessage, readValidationErrors } from './api.model';
import { readListQuery, writeListQuery } from './list-query-params';
import { EMPTY_QUERY } from './pagination.model';

describe('list query parameters', () => {
  it('reads valid values', () => {
    const params = convertToParamMap({
      page: '3',
      search: ' ann ',
      is_active: 'false',
      service_id: '7',
    });

    expect(readListQuery(params, 'service_id')).toEqual({
      page: 3,
      search: 'ann',
      isActive: false,
      relatedId: 7,
    });
  });

  it('ignores malformed values', () => {
    const params = convertToParamMap({ page: '0', is_active: 'maybe', service_id: 'x' });

    expect(readListQuery(params, 'service_id')).toEqual(EMPTY_QUERY);
  });

  it('leaves defaults out when writing', () => {
    expect(writeListQuery(EMPTY_QUERY, 'provider_id')).toEqual({
      page: null,
      search: null,
      is_active: null,
      provider_id: null,
    });
    expect(
      writeListQuery({ page: 2, search: 'x', isActive: true, relatedId: 4 }, 'provider_id'),
    ).toEqual({ page: 2, search: 'x', is_active: true, provider_id: 4 });
  });
});

describe('API errors', () => {
  it('keeps only well-formed validation errors', () => {
    expect(readValidationErrors({ errors: { name: ['Taken.'], email: 'bad', n: [1] } })).toEqual({
      name: ['Taken.'],
    });
    expect(readValidationErrors(null)).toEqual({});
    expect(readValidationErrors({ errors: [] })).toEqual({});
  });

  it('reads the message of an error response', () => {
    const conflict = new HttpErrorResponse({ status: 409, error: { message: 'In use.' } });

    expect(readErrorMessage(conflict, 'Fallback.')).toBe('In use.');
    expect(readErrorMessage(new HttpErrorResponse({ status: 409 }), 'Fallback.')).toBe('Fallback.');
    expect(readErrorMessage(new Error('x'), 'Fallback.')).toBe('Fallback.');
  });
});
