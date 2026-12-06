'use client';
import { getLevel, getNode } from '../core/registry';
import { useLZ } from '../core/store';
import { useEngine } from '../engine/state';
import { rig } from '../engine/rig';
import { MODAL, useExp } from '../experience/store';
import { useLearn } from '../learning/lib/store';
import { LEARN_MODAL } from '../learning/ui/common';
import { missions } from '../missions/data';
import { useMissionUI } from '../missions/ui';
import { LABS } from '../simulation/labs/catalog';
import { chooseElement, chooseMolecule, exploreMaterial, exploreNode, inspectNode, jumpToLevel } from './navigation';
import { useMenu } from './menuState';
import { useModuleNavigation } from './moduleNavigation';
import type { SearchTarget } from './search';

export function searchTargetNeedsScene(target: SearchTarget): boolean {
  return ['level', 'material', 'molecule', 'element', 'node', 'mission', 'tour'].includes(target.kind);
}

/** All results reuse existing navigation/module actions; no synthetic clicks or duplicate workspaces. */
export function openSearchTarget(target: SearchTarget): boolean {
  if (searchTargetNeedsScene(target) && (useEngine.getState().transitioning || rig.locked)) return false;
  if (target.kind === 'level' && !getLevel(target.id)) return false;
  if (target.kind === 'node' && !getNode(target.id)) return false;
  if (target.kind === 'lab' && target.id && !LABS.some((lab) => lab.id === target.id)) return false;
  if (target.kind === 'mission' && target.id && !missions.some((mission) => mission.id === target.id)) return false;
  const lz = useLZ.getState();
  useMenu.getState().setSearchQuery('');
  useExp.getState().set({ introOpen: false, coachOpen: false });
  switch (target.kind) {
    case 'menu': useMenu.getState().openSection(target.section); break;
    case 'learn':
      useLearn.getState().setTab(target.tab);
      lz.setOpenModal(LEARN_MODAL);
      useMenu.getState().close();
      break;
    case 'lab':
      useModuleNavigation.getState().requestLab(target.id);
      lz.setOpenModal('labs');
      useMenu.getState().close();
      break;
    case 'simulation':
      useModuleNavigation.getState().requestSimulation(target.tab);
      useMenu.getState().openSection('scene');
      break;
    case 'mission':
      if (!target.id) {
        useMenu.getState().openSection(lz.mission ? 'scene' : 'learn');
        if (!lz.mission) useMissionUI.getState().setPickerOpen(true);
      } else {
        useMissionUI.getState().setPickerOpen(false);
        useMenu.getState().close();
        lz.focusNode(null);
        lz.startMission(target.id);
      }
      break;
    case 'tour':
      lz.setOpenModal(null);
      useExp.getState().set({ tourOpen: true });
      useMenu.getState().close();
      break;
    case 'photo':
      lz.setOpenModal(MODAL.photo);
      useMenu.getState().close();
      break;
    case 'level': jumpToLevel(target.id); break;
    case 'material': exploreMaterial(target.id); break;
    case 'molecule': chooseMolecule(target.id); break;
    case 'element':
      // A search result is explicitly an atom; the in-scene selector may still preserve a nucleus view.
      if (lz.currentLevel === 'L14') lz.goToLevel('L13');
      chooseElement(target.symbol);
      break;
    case 'node':
      if (getNode(target.id)?.zoomTo) exploreNode(target.id);
      else { inspectNode(target.id); useMenu.getState().openSection('details'); }
      break;
  }
  return true;
}
