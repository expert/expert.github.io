import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function wrapWordsInKbdTags(
	input: string,
	words: { word: string; class: string; index?: number }[]
): string {
	let result = input;

	words.forEach(({ word, class: className, index }) => {
		let regex = new RegExp(`(${word})`, 'g');
		let matches = [...result.matchAll(regex)];

		if (index !== undefined) {
			if (matches[index]) {
				let match = matches[index];
				let startIndex = match.index!;
				result = replaceAtIndex(
					result,
					startIndex,
					word.length,
					`<kbd class="${className}">${word}</kbd>`
				);
			}
		} else {
			// Wrap all occurrences
			result = result.replace(regex, `<kbd class="${className}">$1</kbd>`);
		}
	});

	return result;
}

// Helper function to replace at a specific index
export function replaceAtIndex(
	str: string,
	index: number,
	length: number,
	replacement: string
): string {
	return str.slice(0, index) + replacement + str.slice(index + length);
}


export const emphasize = (text: string) => text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
