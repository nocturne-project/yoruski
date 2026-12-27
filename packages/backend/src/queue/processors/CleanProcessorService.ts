/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { In, LessThan, IsNull, Not } from 'typeorm';
import { DI } from '@/di-symbols.js';
import type { RoleAssignmentsRepository, UserIpsRepository, UserSignupIpsRepository, UserPendingsRepository } from '@/models/_.js';
import type Logger from '@/logger.js';
import { bindThis } from '@/decorators.js';
import { IdService } from '@/core/IdService.js';
import { QueueLoggerService } from '../QueueLoggerService.js';
import type * as Bull from 'bullmq';

@Injectable()
export class CleanProcessorService {
	private logger: Logger;

	constructor(
		@Inject(DI.userIpsRepository)
		private userIpsRepository: UserIpsRepository,

		@Inject(DI.userSignupIpsRepository)
		private userSignupIpsRepository: UserSignupIpsRepository,

		@Inject(DI.userPendingsRepository)
		private userPendingsRepository: UserPendingsRepository,

		@Inject(DI.roleAssignmentsRepository)
		private roleAssignmentsRepository: RoleAssignmentsRepository,

		private queueLoggerService: QueueLoggerService,
		private idService: IdService,
	) {
		this.logger = this.queueLoggerService.logger.createSubLogger('clean');
	}

	@bindThis
	public async process(): Promise<void> {
		this.logger.info('Cleaning...');

		const ipExpiresBefore = new Date(Date.now() - (1000 * 60 * 60 * 24 * 90));

		this.userIpsRepository.delete({
			createdAt: LessThan(ipExpiresBefore),
		});

		this.userSignupIpsRepository.delete({
			createdAt: LessThan(ipExpiresBefore),
		});

		// メール認証を終えなかった登録申請の IP も同じ期間で消す
		this.userPendingsRepository.update({
			id: LessThan(this.idService.gen(ipExpiresBefore.getTime())),
			signupIp: Not(IsNull()),
		}, {
			signupIp: null,
		});

		const expiredRoleAssignments = await this.roleAssignmentsRepository.createQueryBuilder('assign')
			.where('assign.expiresAt IS NOT NULL')
			.andWhere('assign.expiresAt < :now', { now: new Date() })
			.getMany();

		if (expiredRoleAssignments.length > 0) {
			await this.roleAssignmentsRepository.delete({
				id: In(expiredRoleAssignments.map(x => x.id)),
			});
		}

		this.logger.succ('Cleaned.');
	}
}
