import { fireEvent } from '@testing-library/dom';

import { combine } from '../../../src/entry-point/combine';
import {
	draggable,
	dropTargetForElements,
	monitorForElements,
} from '../../../src/entry-point/element/adapter';
import {
	appendToBody,
	firePointer,
	getBubbleOrderedPath,
	getDefaultInput,
	getElements,
	reset,
	setElementFromPointWithPath,
	userEvent,
} from '../_util';

import { getHoneyPot } from './_util';

afterEach(reset);

it('should not update drop targets when dragover fires on honey pot with unchanged pointer position (scroll jitter fix)', () => {
	const [draggableEl, dropTargetEl] = getElements('div');
	const ordered: string[] = [];
	const cleanups = [
		combine(
			appendToBody(draggableEl, dropTargetEl),
			draggable({
				element: draggableEl,
				onGenerateDragPreview: () => ordered.push('draggable:preview'),
				onDragStart: () => ordered.push('draggable:start'),
				onDropTargetChange: () => ordered.push('draggable:change'),
				onDrag: () => ordered.push('draggable:drag'),
				onDrop: () => ordered.push('draggable:drop'),
			}),
			dropTargetForElements({
				element: dropTargetEl,
				onDragStart: () => ordered.push('dropTarget:start'),
				onDragEnter: () => ordered.push('dropTarget:enter'),
				onDragLeave: () => ordered.push('dropTarget:leave'),
				onDrop: () => ordered.push('dropTarget:drop'),
			}),
			monitorForElements({
				onDragStart: () => ordered.push('monitor:start'),
				onDropTargetChange: () => ordered.push('monitor:change'),
				onDrag: () => ordered.push('monitor:drag'),
				onDrop: () => ordered.push('monitor:drop'),
			}),
		),
	];

	// Start a drag
	firePointer.down(draggableEl, { clientX: 10, clientY: 10 });
	firePointer.move(draggableEl, { clientX: 12, clientY: 12 });

	userEvent.lift(draggableEl, getDefaultInput({ clientX: 10, clientY: 10 }));

	expect(ordered).toEqual([
		'draggable:preview',
		'draggable:start',
		'dropTarget:start',
		'monitor:start',
	]);
	ordered.length = 0;

	const honeyPot = getHoneyPot();

	// Move over the drop target first to establish drop targets
	fireEvent.dragEnter(dropTargetEl, { clientX: 15, clientY: 15 });
	expect(ordered).toEqual([
		'draggable:change',
		'dropTarget:enter',
		'monitor:change',
	]);
	ordered.length = 0;

	// Simulate scroll: honey pot is event target, but underneath content has shifted
	// to a different element. The pointer position has NOT changed.
	cleanups.push(
		setElementFromPointWithPath(getBubbleOrderedPath([honeyPot, draggableEl])),
	);

	// Fire dragOver on honey pot with the SAME clientX/clientY as the current state
	fireEvent.dragOver(honeyPot, { clientX: 15, clientY: 15 });

	// The early return should prevent drop target recalculation,
	// so no onDropTargetChange event should fire.
	// onDrag should still fire because the dragover listener calls dispatch.drag after onUpdateEvent.
	expect(ordered).toEqual(['draggable:drag', 'monitor:drag']);

	fireEvent.drop(dropTargetEl);

	combine(...cleanups)();
});

it('should still update drop targets when dragover fires on honey pot with changed pointer position', () => {
	const [draggableEl, A, B] = getElements('div');
	const ordered: string[] = [];
	const cleanups = [
		combine(
			appendToBody(draggableEl, A, B),
			draggable({
				element: draggableEl,
				onGenerateDragPreview: () => ordered.push('draggable:preview'),
				onDragStart: () => ordered.push('draggable:start'),
				onDropTargetChange: () => ordered.push('draggable:change'),
				onDrag: () => ordered.push('draggable:drag'),
				onDrop: () => ordered.push('draggable:drop'),
			}),
			dropTargetForElements({
				element: A,
				onDragStart: () => ordered.push('A:start'),
				onDragEnter: () => ordered.push('A:enter'),
				onDragLeave: () => ordered.push('A:leave'),
				onDrop: () => ordered.push('A:drop'),
			}),
			dropTargetForElements({
				element: B,
				onDragStart: () => ordered.push('B:start'),
				onDragEnter: () => ordered.push('B:enter'),
				onDragLeave: () => ordered.push('B:leave'),
				onDrop: () => ordered.push('B:drop'),
			}),
			monitorForElements({
				onDragStart: () => ordered.push('monitor:start'),
				onDropTargetChange: () => ordered.push('monitor:change'),
				onDrag: () => ordered.push('monitor:drag'),
				onDrop: () => ordered.push('monitor:drop'),
			}),
		),
	];

	// Start a drag
	firePointer.down(draggableEl, { clientX: 10, clientY: 10 });
	firePointer.move(draggableEl, { clientX: 12, clientY: 12 });

	userEvent.lift(draggableEl, getDefaultInput({ clientX: 10, clientY: 10 }));

	expect(ordered).toEqual([
		'draggable:preview',
		'draggable:start',
		'monitor:start',
	]);
	ordered.length = 0;

	// Move over A to establish drop targets
	fireEvent.dragEnter(A, { clientX: 15, clientY: 15 });
	expect(ordered).toEqual([
		'draggable:change',
		'A:enter',
		'monitor:change',
	]);
	ordered.length = 0;

	const honeyPot = getHoneyPot();

	// Simulate pointer moving over honey pot with DIFFERENT clientX/clientY
	// The element under the honey pot is now B
	cleanups.push(
		setElementFromPointWithPath(getBubbleOrderedPath([honeyPot, B])),
	);

	// Fire dragOver on honey pot with DIFFERENT clientX/clientY (pointer moved)
	fireEvent.dragOver(honeyPot, { clientX: 20, clientY: 20 });

	// Because the pointer moved, the early return does NOT apply.
	// Normal behavior: drop targets should update from [A] to [B].
	expect(ordered).toEqual([
		'draggable:change',
		'A:leave',
		'B:enter',
		'monitor:change',
		'draggable:drag',
		'monitor:drag',
	]);

	fireEvent.drop(B);

	combine(...cleanups)();
});
