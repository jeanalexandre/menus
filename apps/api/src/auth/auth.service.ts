import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { Repository } from 'typeorm';
import { LoginAttempts } from './login-attempts.js';
import type { Session } from './session.js';
import { SESSION_DURATION_MS } from './session-cookie.js';
import { User } from './user.entity.js';

export const WRONG_CREDENTIALS = 'Identifiant ou mot de passe incorrect.';

export class TooManyAttemptsException extends HttpException {
  constructor(readonly retryAfterSeconds: number) {
    super('Trop de tentatives échouées.', HttpStatus.TOO_MANY_REQUESTS);
  }
}

// Verified against when the identifier is unknown, so both failures take the same time.
const DUMMY_HASH = argon2.hash('unknown user');

interface Claims {
  sub: number;
  hid: number;
}

@Injectable()
export class AuthService {
  private readonly attempts: LoginAttempts;

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
    @Optional() @Inject('AUTH_CLOCK') private readonly now: () => number = Date.now,
  ) {
    this.attempts = new LoginAttempts(now);
  }

  async login(username: string, password: string): Promise<string> {
    const wait = this.attempts.retryAfterMs(username);
    if (wait > 0) throw new TooManyAttemptsException(Math.ceil(wait / 1000));

    const user = await this.users.findOne({ where: { username } });
    const valid = await argon2.verify(user?.passwordHash ?? (await DUMMY_HASH), password);
    if (!user || !valid) {
      this.attempts.fail(username);
      throw new UnauthorizedException(WRONG_CREDENTIALS);
    }
    this.attempts.reset(username);
    // Signed with the user's own password hash: it never leaves the database, and a new
    // password invalidates every session. No extra secret to configure.
    return this.jwt.signAsync(
      { sub: user.id, hid: user.householdId, iat: Math.floor(this.now() / 1000) },
      { secret: user.passwordHash, expiresIn: Math.floor(SESSION_DURATION_MS / 1000) },
    );
  }

  async verify(token: string): Promise<Session> {
    const unsigned = this.jwt.decode<Claims | null>(token);
    if (!unsigned || typeof unsigned.sub !== 'number') throw new UnauthorizedException();
    const user = await this.users.findOne({ where: { id: unsigned.sub } });
    if (!user) throw new UnauthorizedException();
    try {
      const claims = await this.jwt.verifyAsync<Claims>(token, {
        secret: user.passwordHash,
        clockTimestamp: Math.floor(this.now() / 1000),
      });
      return { userId: claims.sub, householdId: user.householdId };
    } catch {
      throw new UnauthorizedException();
    }
  }
}
