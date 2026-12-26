/** معرّف المستخدم من التوكن **بلا تحقق**. للتلميح فقط (بدء قراءة مبكرة)، ولا يُبنى عليه أي قرار صلاحية */
export function unverifiedSub(token: string | undefined): string | null {
  try {
    const sub = JSON.parse(atob(token!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub;
    return typeof sub === 'string' && /^[0-9a-f-]{36}$/i.test(sub) ? sub : null;
  } catch { return null; }
}
