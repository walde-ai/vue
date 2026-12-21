import { useWalde, type Walde } from '../../index';

// useWalde() returns the full browser SDK client: Cloud APIs and auth are reachable from it.
const walde: Walde = useWalde();
walde.cloud().api();
walde.auth();
