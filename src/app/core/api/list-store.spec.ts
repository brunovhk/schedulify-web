import { Subject, throwError } from 'rxjs';
import { Paginated } from '../../shared/models/pagination.model';
import { pageOf } from '../../shared/models/testing';
import { ListStore } from './list-store';

describe('ListStore refresh', () => {
  function setup() {
    const answers: Subject<Paginated<string>>[] = [];
    let fail = false;
    const store = new ListStore<string, number>(() => {
      if (fail) {
        return throwError(() => new Error('boom'));
      }
      const answer = new Subject<Paginated<string>>();
      answers.push(answer);
      return answer;
    });

    return {
      store,
      answers,
      failNext: () => {
        fail = true;
      },
    };
  }

  it('shows placeholders for the first load, not a refresh', () => {
    const { store } = setup();

    store.load(1);

    expect(store.isLoading()).toBe(true);
    expect(store.isRefreshing()).toBe(false);
    expect(store.view()).toBe('loading');
  });

  it('keeps reading as loaded while a later load replaces the rows', () => {
    const { store, answers } = setup();

    store.load(1);
    answers[0]?.next(pageOf(['a', 'b']));
    store.load(2);

    expect(store.status()).toBe('loading');
    expect(store.isRefreshing()).toBe(true);
    expect(store.view()).toBe('loaded');
    expect(store.items()).toEqual(['a', 'b']);

    answers[1]?.next(pageOf(['c']));
    expect(store.isRefreshing()).toBe(false);
    expect(store.items()).toEqual(['c']);
  });

  it('starts from placeholders again after a failure, as the old rows are out of date', () => {
    const { store, answers, failNext } = setup();

    store.load(1);
    answers[0]?.next(pageOf(['a']));
    failNext();
    store.load(2);

    expect(store.view()).toBe('error');
    expect(store.isRefreshing()).toBe(false);
  });
});

describe('ListStore update', () => {
  function loaded() {
    const answer = new Subject<Paginated<{ id: number; name: string }>>();
    const store = new ListStore<{ id: number; name: string }, number>(() => answer);

    store.load(1);
    answer.next(
      pageOf([
        { id: 1, name: 'a' },
        { id: 2, name: 'b' },
      ]),
    );

    return { store, answer };
  }

  it('changes one row at once and can put it back', () => {
    const { store } = loaded();

    const undo = store.update(
      (item) => item.id === 2,
      (item) => ({ ...item, name: 'changed' }),
    );
    expect(store.items().map((item) => item.name)).toEqual(['a', 'changed']);

    undo();
    expect(store.items().map((item) => item.name)).toEqual(['a', 'b']);
  });

  it('does nothing when the row is not there, and does not undo over newer rows', () => {
    const { store, answer } = loaded();

    expect(
      store.update(
        (item) => item.id === 9,
        (item) => item,
      ),
    ).toBeInstanceOf(Function);
    expect(store.items()).toHaveLength(2);

    const undo = store.update(
      (item) => item.id === 1,
      (item) => ({ ...item, name: 'changed' }),
    );
    store.load(1);
    answer.next(pageOf([{ id: 1, name: 'fresh' }]));
    undo();

    expect(store.items().map((item) => item.name)).toEqual(['fresh']);
  });
});
