/** Changes with every new password. A login remembers it, and ends when it is no longer the same. */
const passwordVersion = ({ passwordChangedAt }: { passwordChangedAt?: Date | null }) => passwordChangedAt?.getTime() ?? 0;

export default passwordVersion;
