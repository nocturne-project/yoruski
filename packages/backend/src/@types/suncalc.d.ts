/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// よるすきー: NightTimeService で使う範囲だけの型定義（@types/suncalc の代わり）
declare module 'suncalc' {
	export interface GetTimesResult {
		sunrise: Date;
		sunset: Date;
		[key: string]: Date;
	}

	export function getTimes(date: Date, latitude: number, longitude: number, height?: number): GetTimesResult;

	const SunCalc: {
		getTimes: typeof getTimes;
	};
	export default SunCalc;
}
