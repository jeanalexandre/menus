import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ProblemDetailsFilter, toProblem } from './problem-details.filter.js';

describe('toProblem', () => {
  it('describes an HTTP exception as RFC 9457 problem details', () => {
    const problem = toProblem(new NotFoundException('No such thing'), '/api/things/1');
    expect(problem).toEqual({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: 'No such thing',
      instance: '/api/things/1',
    });
  });

  it('lists validation messages in the detail', () => {
    const problem = toProblem(
      new BadRequestException({ message: ['a must be set', 'b must be set'] }),
      '/api/x',
    );
    expect(problem.status).toBe(400);
    expect(problem.detail).toBe('a must be set; b must be set');
  });

  it('carries the extensions of the response body: the existing resource and the field errors', () => {
    const conflict = toProblem(
      new ConflictException({ message: 'Exists', existing: { id: 3 } }),
      '/api/x',
    );
    expect(conflict).toMatchObject({ status: 409, detail: 'Exists', existing: { id: 3 } });
    const invalid = toProblem(
      new BadRequestException({ message: 'Bad', errors: { name: 'Required' } }),
      '/api/x',
    );
    expect(invalid).toMatchObject({ errors: { name: 'Required' } });
  });

  it('hides the cause of an unexpected error', () => {
    const problem = toProblem(new Error('password=hunter2'), '/api/x');
    expect(problem.status).toBe(500);
    expect(problem.title).toBe('Internal Server Error');
    expect(JSON.stringify(problem)).not.toContain('hunter2');
  });
});

describe('ProblemDetailsFilter', () => {
  it('answers with the problem+json media type', () => {
    const res = { status: vi.fn().mockReturnThis(), type: vi.fn().mockReturnThis(), send: vi.fn() };
    const host = {
      switchToHttp: () => ({
        getResponse: () => res,
        getRequest: () => ({ originalUrl: '/api/x' }),
      }),
    };
    new ProblemDetailsFilter().catch(new NotFoundException(), host as never);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.type).toHaveBeenCalledWith('application/problem+json');
    expect(res.send).toHaveBeenCalledWith(expect.objectContaining({ status: 404 }));
  });
});

function hostWith(res: object) {
  return {
    switchToHttp: () => ({
      getResponse: () => res,
      getRequest: () => ({ originalUrl: '/api/x' }),
    }),
  };
}

describe('ProblemDetailsFilter logging', () => {
  const makeRes = () => ({
    status: vi.fn().mockReturnThis(),
    type: vi.fn().mockReturnThis(),
    send: vi.fn(),
  });

  it('logs an unexpected error at error level with its message and stack, and hides it from the client', () => {
    const logger = { error: vi.fn() };
    const res = makeRes();
    const failure = new Error('boom');
    new ProblemDetailsFilter(logger as never).catch(failure, hostWith(res) as never);
    expect(logger.error).toHaveBeenCalledWith('boom', failure.stack);
    expect(JSON.stringify(res.send.mock.calls)).not.toContain('boom');
  });

  it('does not log an expected HTTP error', () => {
    const logger = { error: vi.fn() };
    new ProblemDetailsFilter(logger as never).catch(
      new NotFoundException(),
      hostWith(makeRes()) as never,
    );
    expect(logger.error).not.toHaveBeenCalled();
  });
});
