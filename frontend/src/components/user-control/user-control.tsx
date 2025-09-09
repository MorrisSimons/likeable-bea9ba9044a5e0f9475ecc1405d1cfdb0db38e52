"use client";

import { UserButton } from "@clerk/clerk-react";

import { useCurrentTheme } from "../../hooks/use-current-theme";

interface UserControlProps {
  showName?: boolean;
}

const UserControl = ({ showName }: UserControlProps) => {
  const currentTheme = useCurrentTheme();

  return (
    <UserButton
      showName={showName}
      appearance={{
        elements: {
          userButtonBox: "rounded-md!",
          userButtonAvatarBox: "rounded-md! size-8!",
          userButtonTrigger: "rounded-md!",
        },
        variables: currentTheme === "dark" ? {
          colorPrimary: "#0F172A",
          colorBackground: "#0F172A",
          colorInputBackground: "#1E293B",
          colorInputText: "#F8FAFC",
        } : undefined,
      }}
    />
  );
};

export { UserControl };
