/** Three.js is downloaded only when a page actually shows a 3D view. */
import { lazy, type ComponentProps } from 'react';

type Name = keyof typeof import('./scenes');
const pick = (name: Name) => lazy<React.ComponentType<any>>(() => import('./scenes').then((m) => ({ default: m[name] })));
const Login = pick('LoginScene');
const Building = pick('BuildingScene');
const Parking = pick('ParkingScene');
const Facility = pick('FacilityScene');

export const LoginScene = () => <Login />;
export const BuildingScene = (p: ComponentProps<typeof import('./scenes').BuildingScene>) => <Building {...p} />;
export const ParkingScene = (p: ComponentProps<typeof import('./scenes').ParkingScene>) => <Parking {...p} />;
export const FacilityScene = (p: ComponentProps<typeof import('./scenes').FacilityScene>) => <Facility {...p} />;
