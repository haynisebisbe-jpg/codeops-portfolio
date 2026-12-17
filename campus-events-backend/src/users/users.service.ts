import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Role } from '../auth/enums/role.enum';

export interface User {
  id: number;
  email: string;
  passwordHash: string;
  roles: string[];
  refreshHash: string | null;
}

@Injectable()
export class UsersService {
  private users: User[] = [];
  private nextId = 31;

  constructor() {
    if (process.env.NODE_ENV !== 'production') {
      const passwordHash = bcrypt.hashSync('Password123!', 12);

      this.users = [
        { id: 1, email: 'admin@campus.edu', passwordHash, roles: ['admin'], refreshHash: null },
        { id: 10, email: 'organizer1@campus.edu', passwordHash, roles: ['organizer'], refreshHash: null },
        { id: 20, email: 'organizer2@campus.edu', passwordHash, roles: ['organizer'], refreshHash: null },
        { id: 30, email: 'student@campus.edu', passwordHash, roles: ['student'], refreshHash: null },
      ];
    }
  }

  async findByEmail(email: string): Promise<User | undefined> {
    return this.users.find((user) => user.email === email);
  }

  async findById(id: number): Promise<User | undefined> {
    return this.users.find((user) => user.id === id);
  }

  async create(data: { email: string; passwordHash: string }): Promise<User> {
    const user: User = {
      id: this.nextId++,
      email: data.email,
      passwordHash: data.passwordHash,
      roles: [Role.STUDENT],
      refreshHash: null,
    };

    this.users.push(user);
    return user;
  }

  async setRefreshHash(id: number, hash: string | null): Promise<void> {
    const user = await this.findById(id);
    if (user) user.refreshHash = hash;
  }
}
